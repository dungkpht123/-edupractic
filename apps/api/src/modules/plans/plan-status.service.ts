import { Injectable } from '@nestjs/common';
import type { Readiness } from '@edupractic/contract';
import { context, currentUser } from '../../common/context.ts';
import { rule, stateChanged } from '../../common/errors.ts';
import { formatDate } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { getPlan, working } from '../../db/scope.ts';
import type { InternshipPlan } from '../../generated/prisma/client.ts';
import type { PlanStatus, Role } from '../../generated/prisma/enums.ts';

type SignedBy = Partial<Pick<InternshipPlan, 'submittedById' | 'approvedById'>>;

/** The life of a plan: draft, submitted, approved, published, closed or cancelled. */
@Injectable()
export class PlanStatusService {
  constructor(private readonly db: PrismaService) {}

  async readiness(id: string): Promise<Readiness> {
    return readiness(this.db, await getPlan(this.db, id));
  }

  submit(id: string) {
    return this.change(id, ['DRAFT'], 'SUBMITTED', async (tx, plan) => {
      const { blocking } = await readiness(tx, plan);
      if (blocking.length) rule(blocking.join(' '));
      await audit(tx, 'plan.submit', stored('Trình duyệt kế hoạch {name}', { name: plan.name }), { planId: id, entityId: id });
      await notify(tx, await usersWithRole(tx, 'LEADER'), stored('Kế hoạch chờ phê duyệt'), stored('{code} {name} đang chờ bạn phê duyệt.', { code: plan.code, name: plan.name }));
      return { submittedById: currentUser().id };
    });
  }

  approve(id: string) {
    return this.change(id, ['SUBMITTED'], 'APPROVED', async (tx, plan) => {
      // BR-08: an administrator may approve their own plan, and the history shows it.
      if (plan.submittedById === currentUser().id && context().role !== 'ADMIN' && context().role !== 'SUPER_ADMIN') rule(t('Người trình kế hoạch không được tự phê duyệt.'));
      await audit(tx, 'plan.approve', stored('Phê duyệt kế hoạch {name}', { name: plan.name }), { planId: id, entityId: id });
      await notify(tx, [plan.submittedById], stored('Kế hoạch đã được phê duyệt'), stored('{code} {name} đã được phê duyệt.', { code: plan.code, name: plan.name }));
      return { approvedById: currentUser().id };
    });
  }

  return(id: string, why: string) {
    return this.change(id, ['SUBMITTED'], 'DRAFT', async (tx, plan) => {
      await audit(tx, 'plan.return', stored('Trả lại kế hoạch {name}', { name: plan.name }), { planId: id, entityId: id, reason: why });
      await notify(tx, [plan.submittedById], stored('Kế hoạch cần chỉnh sửa'), stored('{code} {name} được trả lại. Lý do: {why}', { code: plan.code, name: plan.name, why }));
      return { submittedById: null };
    }, why);
  }

  publish(id: string) {
    return this.change(id, ['APPROVED'], 'PUBLISHED', async (tx, plan) => {
      const { name } = plan;
      await audit(tx, 'plan.publish', stored('Công bố kế hoạch {name}', { name }), { planId: id, entityId: id });
      const dates = { startDate: formatDate(plan.startDate), endDate: formatDate(plan.endDate) };
      await notify(tx, await participants(tx, id), stored('Công bố kế hoạch kiến tập'), stored('{name} diễn ra từ {startDate} đến {endDate}.', { name, ...dates }));
    });
  }

  close(id: string) {
    return this.change(id, ['PUBLISHED'], 'CLOSED', async (tx, plan) => {
      const { blocking } = await readiness(tx, plan);
      if (blocking.length) rule(blocking.join(' '));
      await audit(tx, 'plan.close', stored('Kết thúc kế hoạch {name}', { name: plan.name }), { planId: id, entityId: id });
    });
  }

  cancel(id: string, why: string) {
    return this.change(id, working, 'CANCELLED', async (tx, { name, status }) => {
      // A cancelled plan is hidden from its students, so they would lose a result they already have.
      const published = await tx.enrollmentResult.count({ where: { planId: id, status: 'PUBLISHED' } });
      if (published) rule(t('Đợt đã công bố kết quả của {count} sinh viên nên không thể hủy. Hãy mở lại các kết quả đó trước.', { count: published }));
      await audit(tx, 'plan.cancel', stored('Hủy kế hoạch {name}', { name }), { planId: id, entityId: id, reason: why });
      const people = status === 'PUBLISHED' ? await participants(tx, id) : await usersWithRole(tx, 'MANAGER');
      await notify(tx, people, stored('Kế hoạch kiến tập đã bị hủy'), stored('{name} đã bị hủy. Lý do: {why}', { name, why }));
    }, why);
  }

  /** Locks the plan, checks the old status, runs the step, then records the change with the fields that the step returns. */
  private change(id: string, from: PlanStatus[], to: PlanStatus, step: (tx: Db, plan: InternshipPlan) => Promise<SignedBy | void>, comment?: string) {
    return this.db.write(async (tx) => {
      await tx.$queryRaw`SELECT id FROM internship_plans WHERE id = ${id}::uuid FOR UPDATE`;
      const plan = await getPlan(tx, id);
      if (!from.includes(plan.status)) stateChanged();
      const signedBy = await step(tx, plan);
      await tx.internshipPlan.update({ where: { id }, data: { status: to, ...signedBy } });
      await tx.planStatusHistory.create({ data: { planId: id, fromStatus: plan.status, toStatus: to, actorId: currentUser().id, comment } });
    });
  }
}

const usersWithRole = async (tx: Db, role: Role) => (await tx.userRole.findMany({ where: { role } })).map((row) => row.userId);

/** Everyone assigned to the plan. */
async function participants(tx: Db, planId: string) {
  const students = await tx.enrollment.findMany({ where: { planId, status: 'CONFIRMED' }, select: { studentId: true } });
  const groups = await tx.internshipGroup.findMany({ where: { planId }, select: { lecturerId: true, mentorId: true } });
  return [...students.map((e) => e.studentId), ...groups.flatMap((g) => [g.lecturerId, g.mentorId])];
}

/**
 * What is still missing before the next step. Blocking items stop it, warnings do not (BR-07, BR-22).
 * One query after the other, because it also runs inside a transaction, which has a single connection.
 */
async function readiness(db: Db, plan: InternshipPlan): Promise<Readiness> {
  const blocking: string[] = [];
  const warnings: string[] = [];
  const where = { planId: plan.id };
  if (plan.status === 'DRAFT') {
    const criteria = await db.evaluationCriterion.findMany({ where });
    const levels = await db.gradeLevel.findMany({ where });
    const requirements = await db.evidenceRequirement.count({ where });
    const schools = await db.planHostSchool.count({ where });
    if (plan.lecturerWeight === null) blocking.push(t('Chưa nhập trọng số đánh giá.'));
    for (const [kind, weight, side] of [['LECTURER', plan.lecturerWeight, t('giảng viên')], ['MENTOR', plan.mentorWeight, t('cơ sở')]] as const) {
      if (weight && !criteria.some((k) => k.evaluatorKind === kind)) blocking.push(t('Chưa có tiêu chí đánh giá của {side}.', { side }));
    }
    if (!levels.some((g) => Number(g.minScore) === 0)) blocking.push(t('Thang xếp loại chưa có mức bắt đầu từ 0 điểm.'));
    if (!levels.some((g) => g.isPassing)) blocking.push(t('Thang xếp loại chưa có mức đạt.'));
    if (!requirements) warnings.push(t('Chưa có hạng mục hồ sơ nào.'));
    if (!schools) warnings.push(t('Chưa có cơ sở tiếp nhận dự kiến.'));
  }
  if (working.includes(plan.status)) {
    const pending = await db.enrollment.count({ where: { ...where, status: 'PENDING' } });
    const ungrouped = await db.enrollment.count({ where: { ...where, status: 'CONFIRMED', groupId: null } });
    const unstaffed = await db.internshipGroup.count({ where: { ...where, OR: [{ lecturerId: null }, { mentorId: null }] } });
    const open = await db.enrollment.count({ where: { ...where, status: { in: ['PENDING', 'CONFIRMED'] } } });
    if (pending) warnings.push(t('{count} sinh viên chưa được xác nhận.', { count: pending }));
    if (ungrouped) warnings.push(t('{count} sinh viên đã xác nhận nhưng chưa có nhóm.', { count: ungrouped }));
    if (unstaffed) warnings.push(t('{count} nhóm chưa đủ người hướng dẫn.', { count: unstaffed }));
    if (open && plan.status === 'PUBLISHED') blocking.push(t('{count} sinh viên chưa có kết quả được công bố.', { count: open }));
  }
  return { blocking, warnings };
}
