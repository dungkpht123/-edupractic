import { Injectable } from '@nestjs/common';
import type { JournalDetail, JournalRow, Paged } from '@edupractic/contract';
import { statusCell } from '../../common/cells.ts';
import { acts, currentUser } from '../../common/context.ts';
import { duplicate, fail, found, rule, stateChanged } from '../../common/errors.ts';
import { formatDate, formatWeek, mondayOf, sundayOf, toDay, today, weekNumber } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, matching, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { identityRow, nameOrNull, person, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, lockPlan, supervises } from '../../db/scope.ts';
import type { InternshipPlan, Prisma } from '../../generated/prisma/client.ts';
import type { JournalStatus, SupervisorKind } from '../../generated/prisma/enums.ts';
import { readContent } from './content.ts';
import type { JournalDto, JournalExportQuery, JournalQuery } from './journal.dto.ts';

// The formatted text may hold pictures, so only one entry at a time is read with it.
const journalShape = {
  omit: { content: true },
  include: {
    enrollment: { include: { student: studentIdentity.student, group: true, plan: { select: { status: true, startDate: true } } } }, reviewedBy: person, checkedBy: person,
  },
} satisfies Prisma.JournalEntryDefaultArgs;
const editable: JournalStatus[] = ['DRAFT', 'NEEDS_REVISION'];
/** A draft is the student's own note until it is handed in. */
const readable = (): Prisma.JournalEntryWhereInput => (acts('STUDENT') ? {} : { status: { not: 'DRAFT' } });

function journalRow(entry: Prisma.JournalEntryGetPayload<typeof journalShape>): JournalRow {
  const { enrollment, status } = entry;
  const isOpen = enrollment.plan.status === 'PUBLISHED';
  const isOwn = (kind: SupervisorKind) => isOpen && supervises(enrollment.group, kind);
  return {
    ...identityRow(enrollment), id: entry.id, week: weekNumber(enrollment.plan.startDate, entry.weekStart), weekStart: toDay(entry.weekStart), contentText: entry.contentText, reflection: entry.reflection, status,
    submittedAt: entry.submittedAt?.toISOString() ?? null, reviewedBy: nameOrNull(entry.reviewedBy), reviewedAt: entry.reviewedAt?.toISOString() ?? null,
    reviewComment: entry.reviewComment, checkedBy: nameOrNull(entry.checkedBy), checkedAt: entry.checkedAt?.toISOString() ?? null, checkedComment: entry.checkedComment,
    canEdit: acts('STUDENT') && isOpen && enrollment.status === 'CONFIRMED' && editable.includes(status),
    canConfirm: status === 'SUBMITTED' && isOwn('MENTOR'), canReturn: status === 'SUBMITTED' && (isOwn('MENTOR') || isOwn('LECTURER')),
    canCheck: (status === 'SUBMITTED' || status === 'CONFIRMED') && !entry.checkedAt && isOwn('LECTURER'),
  };
}
const searchable = (row: JournalRow) => {
  const start = new Date(row.weekStart);
  return [row.studentCode, row.fullName, row.groupName, row.contentText, t('Tuần {week}', { week: row.week }), formatDate(start), formatDate(sundayOf(start))];
};
const chosenBy = (query: Pick<JournalQuery, 'status' | 'mine'>) => (row: JournalRow) =>
  (!query.status || row.status === query.status) && (!query.mine || row.canConfirm || row.canCheck);

/**
 * The weekly journal. The student writes one entry for each week (BR-28), the school mentor confirms that the work took place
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
        { header: 'Tuần', kind: 'text' }, { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Nội dung công việc', kind: 'text' }, { header: 'Bài học, vướng mắc', kind: 'text' }, { header: 'Trạng thái', kind: 'text' },
        { header: 'Nhận xét khi duyệt', kind: 'text' }, { header: 'Nhận xét của giảng viên', kind: 'text' },
      ],
      rows: picked.map((row) => [formatWeek(plan.startDate, new Date(row.weekStart)), row.studentCode, row.fullName, row.groupName, row.contentText, row.reflection, statusCell('journal', row.status), row.reviewComment, row.checkedComment]),
    });
  }

  private async rows(planId: string): Promise<JournalRow[]> {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.journalEntry.findMany({
      where: { AND: [readable(), { enrollment: { AND: [{ planId: plan.id }, enrollmentScope()] } }] }, ...journalShape,
      orderBy: [{ weekStart: 'desc' }, { enrollment: { student: { studentCode: 'asc' } } }],
    });
    return rows.map(journalRow);
  }

  async read(id: string): Promise<JournalDetail> {
    const entry = found(await this.db.journalEntry.findFirst({ where: { AND: [{ id }, readable(), { enrollment: enrollmentScope() }] }, include: journalShape.include }));
    return { ...journalRow(entry), content: entry.content };
  }

  async create(enrollmentId: string, dto: JournalDto) {
    const text = await readContent(dto.content);
    return this.db.write(async (tx) => {
      const { planId } = await getEnrollment(tx, enrollmentId);
      const plan = await lockPlan(tx, planId, ['PUBLISHED']);
      const { status, groupId } = await getEnrollment(tx, enrollmentId);
      if (status !== 'CONFIRMED' || !groupId) rule(t('Bạn chưa được xếp nhóm hoặc đã kết thúc đợt kiến tập.'));
      const weekStart = await this.checkWeek(tx, plan, enrollmentId, dto.weekStart);
      const { id } = await tx.journalEntry.create({ data: { ...dto, ...text, enrollmentId, weekStart } });
      return { id };
    });
  }

  async update(id: string, dto: JournalDto) {
    const text = await readContent(dto.content);
    return this.db.write(async (tx) => {
      const { plan, enrollmentId } = await this.own(tx, id, editable);
      const weekStart = await this.checkWeek(tx, plan, enrollmentId, dto.weekStart, id);
      await tx.journalEntry.update({ where: { id }, data: { ...dto, ...text, weekStart } });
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
      const { plan, enrollment, weekStart } = await this.own(tx, id, editable);
      // What the lecturer checked before is not what is handed in now.
      await tx.journalEntry.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: new Date(), checkedById: null, checkedAt: null, checkedComment: null } });
      const what = { name: currentUser().fullName, week: formatWeek(plan.startDate, weekStart) };
      await audit(tx, 'journal.submit', stored('{name} nộp nhật ký tuần {week}', what), { planId: plan.id, entityId: id });
      await notify(tx, [enrollment.group?.mentorId ?? null], stored('Nhật ký chờ xác nhận'), stored('{name} đã nộp nhật ký tuần {week}.', what));
    });
  }

  confirm(id: string, comment: string | null) {
    return this.review(id, ['MENTOR'], async (tx, { planId, name, week, studentId }) => {
      const { count } = await tx.journalEntry.updateMany({
        where: { id, status: 'SUBMITTED' }, data: { status: 'CONFIRMED', reviewComment: comment, reviewedById: currentUser().id, reviewedAt: new Date() },
      });
      if (count === 0) stateChanged();
      await audit(tx, 'journal.confirm', stored('Xác nhận nhật ký tuần {week} của {name}', { week, name }), { planId, entityId: id });
      await notify(tx, [studentId], stored('Nhật ký đã được xác nhận'), stored('Nhật ký tuần {week} của bạn đã được giáo viên cơ sở xác nhận.', { week }));
    });
  }

  requestRevision(id: string, why: string) {
    return this.review(id, ['MENTOR', 'LECTURER'], async (tx, { planId, name, week, studentId }) => {
      const { count } = await tx.journalEntry.updateMany({
        where: { id, status: 'SUBMITTED' }, data: { status: 'NEEDS_REVISION', reviewComment: why, reviewedById: currentUser().id, reviewedAt: new Date() },
      });
      if (count === 0) stateChanged();
      await audit(tx, 'journal.request-revision', stored('Yêu cầu sửa nhật ký tuần {week} của {name}', { week, name }), { planId, entityId: id, reason: why });
      await notify(tx, [studentId], stored('Nhật ký cần sửa'), stored('Nhật ký tuần {week}: {why}', { week, why }));
    });
  }

  check(id: string, comment: string | null) {
    return this.review(id, ['LECTURER'], async (tx, { planId, name, week, studentId }) => {
      const { count } = await tx.journalEntry.updateMany({
        where: { id, status: { in: ['SUBMITTED', 'CONFIRMED'] }, checkedAt: null }, data: { checkedById: currentUser().id, checkedAt: new Date(), checkedComment: comment },
      });
      if (count === 0) stateChanged();
      await audit(tx, 'journal.check', stored('Kiểm tra nhật ký tuần {week} của {name}', { week, name }), { planId, entityId: id });
      if (comment) await notify(tx, [studentId], stored('Giảng viên đã xem nhật ký'), stored('Nhật ký tuần {week}: {why}', { week, why: comment }));
    });
  }

  /** BR-28. Returns the Monday of the week. */
  private async checkWeek(tx: Db, plan: InternshipPlan, enrollmentId: string, day: Date, exceptId?: string) {
    const weekStart = mondayOf(day);
    if (sundayOf(day) < plan.startDate || weekStart > plan.endDate) {
      rule(t('Tuần ghi nhật ký phải nằm trong thời gian kiến tập ({startDate} – {endDate}).', { startDate: formatDate(plan.startDate), endDate: formatDate(plan.endDate) }));
    }
    if (weekStart > today()) rule(t('Chưa thể ghi nhật ký cho tuần trong tương lai.'));
    if (await tx.journalEntry.findFirst({ where: { enrollmentId, weekStart, id: { not: exceptId } } })) duplicate(t('Bạn đã có nhật ký cho tuần {week}.', { week: formatWeek(plan.startDate, weekStart) }));
    return weekStart;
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

  private review(id: string, sides: SupervisorKind[], step: (tx: Db, entry: { planId: string; name: string; week: string; studentId: string }) => Promise<void>) {
    return this.db.write(async (tx) => {
      const { planId, plan, group, studentId, student, weekStart } = await this.locked(tx, id);
      await lockPlan(tx, planId, ['PUBLISHED']);
      if (!sides.some((side) => supervises(group, side))) fail(403, 'FORBIDDEN', t('Việc này thuộc phần của người hướng dẫn phía còn lại.'));
      await step(tx, { planId, name: student.user.fullName, week: formatWeek(plan.startDate, weekStart), studentId });
    });
  }

  /** Out of scope answers 404. So does a draft, for everyone but the student. */
  private async locked(tx: Db, id: string) {
    await tx.$queryRaw`SELECT id FROM journal_entries WHERE id = ${id}::uuid FOR UPDATE`;
    const { enrollmentId, weekStart } = found(await tx.journalEntry.findFirst({ where: { AND: [{ id }, readable()] }, select: { enrollmentId: true, weekStart: true } }));
    return { ...(await getEnrollment(tx, enrollmentId)), weekStart };
  }
}
