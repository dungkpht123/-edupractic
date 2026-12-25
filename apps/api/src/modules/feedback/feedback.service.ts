import { Injectable } from '@nestjs/common';
import type { FeedbackRow, Items, Paged } from '@edupractic/contract';
import { statusCell, timeCell } from '../../common/cells.ts';
import { context, currentUser } from '../../common/context.ts';
import { found, notFound, rule } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { identityRow, person, personName, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, lockPlan, supervises, supervisorKind } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { FeedbackDto, FeedbackExportQuery, FeedbackQuery } from './feedback.dto.ts';

const feedbackInclude = { enrollment: { include: studentIdentity }, activity: { select: { title: true } }, author: person } satisfies Prisma.FeedbackInclude;
const feedbackRow = (f: Prisma.FeedbackGetPayload<{ include: typeof feedbackInclude }>): FeedbackRow => ({
  ...identityRow(f.enrollment), id: f.id, activityId: f.activityId, activityTitle: f.activity?.title ?? null, authorId: f.authorId, authorName: personName(f.author),
  authorKind: f.authorKind, content: f.content, status: f.status, updatedAt: f.updatedAt.toISOString(),
});
/** Drafts are visible to their author only. */
const readable = (): Prisma.FeedbackWhereInput => ({ OR: [{ status: 'SENT' }, { authorId: currentUser().id }] });

@Injectable()
export class FeedbackService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: FeedbackQuery): Promise<Paged<FeedbackRow>> {
    const plan = await getPlan(this.db, planId);
    const records = await this.db.feedback.findMany({
      where: { AND: [readable(), { enrollment: { AND: [{ planId: plan.id }, enrollmentScope()] } }] }, include: feedbackInclude, orderBy: { updatedAt: 'desc' },
    });
    const rows = records.map(feedbackRow);
    const data = rows.filter((f) => (!query.status || f.status === query.status) && (!query.authorKind || f.authorKind === query.authorKind));
    // A draft is counted apart, so the other counts are what the students can read.
    return { ...page(query, data, (f) => [f.studentCode, f.fullName, f.content, f.authorName]), counts: countBy(rows, (f) => (f.status === 'DRAFT' ? f.status : f.authorKind)) };
  }

  async exportList(planId: string, query: FeedbackExportQuery) {
    const plan = await getPlan(this.db, planId);
    const listed = await this.list(plan.id, { ...query, page: 1, pageSize: 5000 });
    const rows = [...listed.data];
    for (let pageNo = 2; rows.length < listed.meta.total; pageNo++) rows.push(...(await this.list(plan.id, { ...query, page: pageNo, pageSize: 5000 })).data);
    const picked = pickRows(query, rows, (row) => row.id);
    return deliver(this.db, {
      title: `Nhận xét ${plan.code}`, kind: 'Nhận xét', fileName: 'Nhan-xet', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Người nhận xét', kind: 'text' }, { header: 'Phía', kind: 'text' }, { header: 'Hoạt động', kind: 'text' },
        { header: 'Nội dung', kind: 'text' }, { header: 'Trạng thái', kind: 'text' }, { header: 'Cập nhật', kind: 'text' },
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, row.groupName, row.authorName, statusCell('supervisor', row.authorKind), row.activityTitle, row.content, statusCell('feedback', row.status), timeCell(row.updatedAt)]),
    });
  }

  async ofStudent(enrollmentId: string): Promise<Items<FeedbackRow>> {
    await getEnrollment(this.db, enrollmentId);
    const rows = await this.db.feedback.findMany({ where: { AND: [{ enrollmentId }, readable()] }, include: feedbackInclude, orderBy: { updatedAt: 'desc' } });
    return { data: rows.map(feedbackRow) };
  }

  create(enrollmentId: string, dto: FeedbackDto) {
    return this.db.write(async (tx) => {
      const { planId, status, groupId } = await getEnrollment(tx, enrollmentId);
      await lockPlan(tx, planId, ['PUBLISHED']);
      if (status === 'WITHDRAWN') rule(t('Sinh viên đã rút khỏi đợt kiến tập.'));
      await this.checkActivity(tx, dto.activityId, groupId);
      const { authorKind, ...fields } = dto;
      const kind = supervisorKind(context().role === 'SUPER_ADMIN' ? authorKind : null);
      const { id } = await tx.feedback.create({ data: { ...fields, enrollmentId, authorId: currentUser().id, authorKind: kind } });
      return { id };
    });
  }

  update(id: string, dto: FeedbackDto) {
    return this.db.write(async (tx) => {
      const { enrollment } = await this.ownDraft(tx, id);
      await this.checkActivity(tx, dto.activityId, enrollment.groupId);
      await tx.feedback.update({ where: { id }, data: { content: dto.content, activityId: dto.activityId } });
    });
  }

  remove(id: string) {
    return this.db.write(async (tx) => {
      await this.ownDraft(tx, id);
      await tx.feedback.delete({ where: { id } });
    });
  }

  send(id: string) {
    return this.db.write(async (tx) => {
      const { enrollmentId } = await this.ownDraft(tx, id);
      const { planId, studentId, student } = await getEnrollment(tx, enrollmentId);
      await tx.feedback.update({ where: { id }, data: { status: 'SENT', sentAt: new Date() } });
      await audit(tx, 'feedback.send', stored('Gửi nhận xét cho {name}', { name: student.user.fullName }), { planId, entityId: id });
      await notify(tx, [studentId], stored('Bạn có nhận xét mới'), stored('{name} đã gửi nhận xét cho bạn.', { name: currentUser().fullName }));
    });
  }

  /** BR-16: sent feedback never changes. BR-22: after the plan is closed, drafts do not change either. The lock stops an edit from slipping in while it is being sent. */
  private async ownDraft(tx: Db, id: string) {
    await tx.$queryRaw`SELECT id FROM feedbacks WHERE id = ${id}::uuid FOR UPDATE`;
    const feedback = found(await tx.feedback.findFirst({
      where: { id, authorId: currentUser().id }, include: { enrollment: { include: { group: true } } },
    }));
    if (feedback.status === 'SENT') rule(t('Nhận xét đã gửi nên không thể sửa hoặc xóa.'));
    if (!supervises(feedback.enrollment.group, feedback.authorKind)) notFound();
    await lockPlan(tx, feedback.enrollment.planId, ['PUBLISHED']);
    return feedback;
  }
  private async checkActivity(tx: Db, activityId: string | null, groupId: string | null) {
    if (activityId && !(await tx.activity.findFirst({ where: { id: activityId, groupId: groupId ?? undefined } }))) notFound();
  }
}
