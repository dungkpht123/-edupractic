import { Injectable } from '@nestjs/common';
import type { JournalRow, Paged } from '@edupractic/contract';
import { dayCell, statusCell } from '../../common/cells.ts';
import { acts, currentUser } from '../../common/context.ts';
import { duplicate, fail, found, rule, stateChanged } from '../../common/errors.ts';
import { formatDate, toDay, today } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, matching, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { identityRow, nameOrNull, person, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, lockPlan, supervises } from '../../db/scope.ts';
import type { InternshipPlan, Prisma } from '../../generated/prisma/client.ts';
import type { JournalStatus, SupervisorKind } from '../../generated/prisma/enums.ts';
import type { JournalDto, JournalExportQuery, JournalQuery } from './journal.dto.ts';

const journalInclude = {
  enrollment: { include: { student: studentIdentity.student, group: true, plan: { select: { status: true } } } }, reviewedBy: person, checkedBy: person,
} satisfies Prisma.JournalEntryInclude;
const editable: JournalStatus[] = ['DRAFT', 'NEEDS_REVISION'];
/** A draft is the student's own note until it is handed in. */
const readable = (): Prisma.JournalEntryWhereInput => (acts('STUDENT') ? {} : { status: { not: 'DRAFT' } });

function journalRow(entry: Prisma.JournalEntryGetPayload<{ include: typeof journalInclude }>): JournalRow {
  const { enrollment, status } = entry;
  const isOpen = enrollment.plan.status === 'PUBLISHED';
  const isOwn = (kind: SupervisorKind) => isOpen && supervises(enrollment.group, kind);
  return {
    ...identityRow(enrollment), id: entry.id, day: toDay(entry.day), content: entry.content, reflection: entry.reflection, status,
    submittedAt: entry.submittedAt?.toISOString() ?? null, reviewedBy: nameOrNull(entry.reviewedBy), reviewedAt: entry.reviewedAt?.toISOString() ?? null,
    reviewComment: entry.reviewComment, checkedBy: nameOrNull(entry.checkedBy), checkedAt: entry.checkedAt?.toISOString() ?? null, checkedComment: entry.checkedComment,
    canEdit: acts('STUDENT') && isOpen && enrollment.status === 'CONFIRMED' && editable.includes(status),
    canConfirm: status === 'SUBMITTED' && isOwn('MENTOR'), canReturn: status === 'SUBMITTED' && (isOwn('MENTOR') || isOwn('LECTURER')),
    canCheck: (status === 'SUBMITTED' || status === 'CONFIRMED') && !entry.checkedAt && isOwn('LECTURER'),
  };
}
const searchable = (row: JournalRow) => [row.studentCode, row.fullName, row.groupName, row.content, formatDate(new Date(row.day))];
const chosenBy = (query: Pick<JournalQuery, 'status' | 'mine'>) => (row: JournalRow) =>
  (!query.status || row.status === query.status) && (!query.mine || row.canConfirm || row.canCheck);

/**
 * The daily journal. The student writes one entry for each day (BR-28), the school mentor confirms that the day took place
 * and the lecturer checks what was written (BR-29).
 */
@Injectable()
export class JournalService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: JournalQuery): Promise<Paged<JournalRow>> {
    const rows = await this.rows(planId);
    return { ...page(query, rows.filter(chosenBy(query)), searchable), counts: countBy(rows, (row) => row.status) };
  }

  async exportList(planId: string, query: JournalExportQuery) {
    const plan = await getPlan(this.db, planId);
    const picked = pickRows(query, matching(query, (await this.rows(plan.id)).filter(chosenBy(query)), searchable), (row) => row.id);
    return deliver(this.db, {
      title: `Nhật ký kiến tập ${plan.code}`, kind: 'Nhật ký kiến tập', fileName: 'Nhat-ky-kien-tap', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Ngày', kind: 'text' }, { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Nội dung công việc', kind: 'text' }, { header: 'Bài học, vướng mắc', kind: 'text' }, { header: 'Trạng thái', kind: 'text' },
        { header: 'Nhận xét khi duyệt', kind: 'text' }, { header: 'Nhận xét của giảng viên', kind: 'text' },
      ],
      rows: picked.map((row) => [dayCell(row.day), row.studentCode, row.fullName, row.groupName, row.content, row.reflection, statusCell('journal', row.status), row.reviewComment, row.checkedComment]),
    });
  }

  private async rows(planId: string): Promise<JournalRow[]> {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.journalEntry.findMany({
      where: { AND: [readable(), { enrollment: { AND: [{ planId: plan.id }, enrollmentScope()] } }] }, include: journalInclude,
      orderBy: [{ day: 'desc' }, { enrollment: { student: { studentCode: 'asc' } } }],
    });
    return rows.map(journalRow);
  }

  create(enrollmentId: string, dto: JournalDto) {
    return this.db.write(async (tx) => {
      const { planId } = await getEnrollment(tx, enrollmentId);
      const plan = await lockPlan(tx, planId, ['PUBLISHED']);
      const { status, groupId } = await getEnrollment(tx, enrollmentId);
      if (status !== 'CONFIRMED' || !groupId) rule(t('Bạn chưa được xếp nhóm hoặc đã kết thúc đợt kiến tập.'));
      await this.checkDay(tx, plan, enrollmentId, dto.day);
      const { id } = await tx.journalEntry.create({ data: { enrollmentId, ...dto } });
      return { id };
    });
  }

  update(id: string, dto: JournalDto) {
    return this.db.write(async (tx) => {
      const { plan, enrollmentId } = await this.own(tx, id, editable);
      await this.checkDay(tx, plan, enrollmentId, dto.day, id);
      await tx.journalEntry.update({ where: { id }, data: { ...dto } });
    });
  }

  remove(id: string) {
    return this.db.write(async (tx) => {
      await this.own(tx, id, ['DRAFT']);
      await tx.journalEntry.delete({ where: { id } });
    });
  }

  submit(id: string) {
    return this.db.write(async (tx) => {
      const { plan, enrollment, day } = await this.own(tx, id, editable);
      // What the lecturer checked before is not what is handed in now.
      await tx.journalEntry.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: new Date(), checkedById: null, checkedAt: null, checkedComment: null } });
      const what = { name: currentUser().fullName, day: formatDate(day) };
      await audit(tx, 'journal.submit', stored('{name} nộp nhật ký ngày {day}', what), { planId: plan.id, entityId: id });
      await notify(tx, [enrollment.group?.mentorId ?? null], stored('Nhật ký chờ xác nhận'), stored('{name} đã nộp nhật ký ngày {day}.', what));
    });
  }

  confirm(id: string, comment: string | null) {
    return this.review(id, ['MENTOR'], async (tx, { planId, name, day, studentId }) => {
      const { count } = await tx.journalEntry.updateMany({
        where: { id, status: 'SUBMITTED' }, data: { status: 'CONFIRMED', reviewComment: comment, reviewedById: currentUser().id, reviewedAt: new Date() },
      });
      if (count === 0) stateChanged();
      await audit(tx, 'journal.confirm', stored('Xác nhận nhật ký ngày {day} của {name}', { day, name }), { planId, entityId: id });
      await notify(tx, [studentId], stored('Nhật ký đã được xác nhận'), stored('Nhật ký ngày {day} của bạn đã được giáo viên cơ sở xác nhận.', { day }));
    });
  }

  requestRevision(id: string, why: string) {
    return this.review(id, ['MENTOR', 'LECTURER'], async (tx, { planId, name, day, studentId }) => {
      const { count } = await tx.journalEntry.updateMany({
        where: { id, status: 'SUBMITTED' }, data: { status: 'NEEDS_REVISION', reviewComment: why, reviewedById: currentUser().id, reviewedAt: new Date() },
      });
      if (count === 0) stateChanged();
      await audit(tx, 'journal.request-revision', stored('Yêu cầu sửa nhật ký ngày {day} của {name}', { day, name }), { planId, entityId: id, reason: why });
      await notify(tx, [studentId], stored('Nhật ký cần sửa'), stored('Nhật ký ngày {day}: {why}', { day, why }));
    });
  }

  check(id: string, comment: string | null) {
    return this.review(id, ['LECTURER'], async (tx, { planId, name, day, studentId }) => {
      const { count } = await tx.journalEntry.updateMany({
        where: { id, status: { in: ['SUBMITTED', 'CONFIRMED'] }, checkedAt: null }, data: { checkedById: currentUser().id, checkedAt: new Date(), checkedComment: comment },
      });
      if (count === 0) stateChanged();
      await audit(tx, 'journal.check', stored('Kiểm tra nhật ký ngày {day} của {name}', { day, name }), { planId, entityId: id });
      if (comment) await notify(tx, [studentId], stored('Giảng viên đã xem nhật ký'), stored('Nhật ký ngày {day}: {why}', { day, why: comment }));
    });
  }

  /** BR-28. */
  private async checkDay(tx: Db, plan: InternshipPlan, enrollmentId: string, day: Date, exceptId?: string) {
    if (day < plan.startDate || day > plan.endDate) {
      rule(t('Ngày ghi nhật ký phải nằm trong thời gian kiến tập ({startDate} – {endDate}).', { startDate: formatDate(plan.startDate), endDate: formatDate(plan.endDate) }));
    }
    if (day > today()) rule(t('Chưa thể ghi nhật ký cho ngày trong tương lai.'));
    if (await tx.journalEntry.findFirst({ where: { enrollmentId, day, id: { not: exceptId } } })) duplicate(t('Bạn đã có nhật ký cho ngày {day}.', { day: formatDate(day) }));
  }

  /** The student's own entry, locked, so it cannot be reviewed while it is being changed. */
  private async own(tx: Db, id: string, allowed: JournalStatus[]) {
    const { planId } = await this.locked(tx, id);
    const plan = await lockPlan(tx, planId, ['PUBLISHED']);
    const entry = await tx.journalEntry.findUniqueOrThrow({ where: { id }, include: { enrollment: { include: { group: true } } } });
    if (!allowed.includes(entry.status)) rule(t('Nhật ký đã nộp nên không thể sửa hoặc xóa.'));
    if (entry.enrollment.status !== 'CONFIRMED') rule(t('Bạn chưa được xếp nhóm hoặc đã kết thúc đợt kiến tập.'));
    return { ...entry, plan };
  }

  private review(id: string, sides: SupervisorKind[], step: (tx: Db, entry: { planId: string; name: string; day: string; studentId: string }) => Promise<void>) {
    return this.db.write(async (tx) => {
      const { planId, group, studentId, student, day } = await this.locked(tx, id);
      await lockPlan(tx, planId, ['PUBLISHED']);
      if (!sides.some((side) => supervises(group, side))) fail(403, 'FORBIDDEN', t('Việc này thuộc phần của người hướng dẫn phía còn lại.'));
      await step(tx, { planId, name: student.user.fullName, day: formatDate(day), studentId });
    });
  }

  /** Out of scope answers 404. So does a draft, for everyone but the student. */
  private async locked(tx: Db, id: string) {
    await tx.$queryRaw`SELECT id FROM journal_entries WHERE id = ${id}::uuid FOR UPDATE`;
    const { enrollmentId, day } = found(await tx.journalEntry.findFirst({ where: { AND: [{ id }, readable()] }, select: { enrollmentId: true, day: true } }));
    return { ...(await getEnrollment(tx, enrollmentId)), day };
  }
}
