import { Injectable } from '@nestjs/common';
import type { EvaluationConfig, Items, Requirement } from '@edupractic/contract';
import { duplicate, found, rule } from '../../common/errors.ts';
import { needReason } from '../../common/dto.ts';
import { formatDate } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { getPlan, lockPlan, openPlans } from '../../db/scope.ts';
import type { EvaluationConfigDto, RequirementDto } from './plans.dto.ts';

const hasDuplicates = (values: unknown[]) => new Set(values).size < values.length;

/** How a plan is scored and which evidence it asks for. Locked once the plan is submitted (BR-09). */
@Injectable()
export class PlanConfigService {
  constructor(private readonly db: PrismaService) {}

  async evaluation(planId: string): Promise<EvaluationConfig> {
    const plan = await getPlan(this.db, planId);
    const [criteria, levels] = await Promise.all([
      this.db.evaluationCriterion.findMany({ where: { planId }, orderBy: [{ evaluatorKind: 'asc' }, { sortOrder: 'asc' }] }),
      this.db.gradeLevel.findMany({ where: { planId }, orderBy: { minScore: 'desc' } }),
    ]);
    return {
      lecturerWeight: plan.lecturerWeight, mentorWeight: plan.mentorWeight,
      criteria: criteria.map(({ id, evaluatorKind, name, maxScore }) => ({ id, evaluatorKind, name, maxScore: Number(maxScore) })),
      gradeLevels: levels.map(({ id, label, minScore, isPassing }) => ({ id, label, minScore: Number(minScore), isPassing })),
    };
  }

  saveEvaluation(planId: string, { lecturerWeight, mentorWeight, criteria, gradeLevels }: EvaluationConfigDto) {
    if (lecturerWeight + mentorWeight !== 100) rule(t('Hai trọng số phải là số nguyên và có tổng bằng 100.'));
    if (hasDuplicates(criteria.map((k) => `${k.evaluatorKind}:${k.name}`))) rule(t('Tên tiêu chí của một phía không được trùng nhau.'));
    if (hasDuplicates(gradeLevels.map((g) => g.minScore)) || hasDuplicates(gradeLevels.map((g) => g.label))) {
      rule(t('Các mức xếp loại không được trùng tên hoặc trùng điểm sàn.'));
    }
    return this.db.write(async (tx) => {
      const plan = await lockPlan(tx, planId, ['DRAFT'], 'UPDATE');
      await tx.internshipPlan.update({ where: { id: planId }, data: { lecturerWeight, mentorWeight } });
      await tx.evaluationCriterion.deleteMany({ where: { planId } });
      await tx.evaluationCriterion.createMany({ data: criteria.map((k, sortOrder) => ({ ...k, planId, sortOrder })) });
      await tx.gradeLevel.deleteMany({ where: { planId } });
      await tx.gradeLevel.createMany({ data: gradeLevels.map((g) => ({ ...g, planId })) });
      await audit(tx, 'plan.evaluation-config', stored('Cập nhật cách đánh giá của {name}', { name: plan.name }), {
        planId, entityId: planId, before: { lecturerWeight: plan.lecturerWeight, mentorWeight: plan.mentorWeight }, after: { lecturerWeight, mentorWeight },
      });
    });
  }

  async requirements(planId: string): Promise<Items<Requirement>> {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.evidenceRequirement.findMany({ where: { planId: plan.id }, orderBy: { dueAt: 'asc' } });
    return { data: rows.map(({ planId: _, dueAt, ...row }) => ({ ...row, dueAt: dueAt.toISOString() })) };
  }

  addRequirement(planId: string, { reason: _, ...dto }: RequirementDto) {
    return this.db.write(async (tx) => {
      await lockPlan(tx, planId, ['DRAFT']);
      await this.checkTitle(tx, planId, dto.title);
      const { id } = await tx.evidenceRequirement.create({ data: { planId, ...dto } });
      await audit(tx, 'requirement.create', stored('Thêm hạng mục {title}', { title: dto.title }), { planId, entityId: id });
    });
  }

  updateRequirement(id: string, dto: RequirementDto) {
    return this.db.write(async (tx) => {
      const requirement = found(await tx.evidenceRequirement.findUnique({ where: { id } }));
      const plan = await lockPlan(tx, requirement.planId, openPlans);
      const { title, dueAt: previous } = requirement;
      const { reason: _, ...fields } = dto;
      const details = { planId: plan.id, entityId: id, before: { title, dueAt: previous }, after: { title: fields.title, dueAt: dto.dueAt } };
      if (plan.status === 'DRAFT') {
        await this.checkTitle(tx, plan.id, dto.title, id);
        await tx.evidenceRequirement.update({ where: { id }, data: fields });
        return audit(tx, 'requirement.update', stored('Cập nhật hạng mục {title}', { title: dto.title }), details);
      }
      // After approval the deadline can only move further away, and students are told why.
      const why = needReason(dto);
      if (dto.dueAt <= previous) rule(t('Sau khi kế hoạch được duyệt chỉ có thể gia hạn, không thể rút ngắn.'));
      await tx.evidenceRequirement.update({ where: { id }, data: { dueAt: dto.dueAt } });
      const dueAt = formatDate(dto.dueAt);
      await audit(tx, 'requirement.extend', stored('Gia hạn nộp {title} đến {dueAt}', { title, dueAt }), { ...details, after: { title, dueAt: dto.dueAt }, reason: why });
      if (plan.status === 'PUBLISHED') {
        const students = await tx.enrollment.findMany({ where: { planId: plan.id, status: 'CONFIRMED' }, select: { studentId: true } });
        await notify(tx, students.map((e) => e.studentId), stored('Gia hạn: {title}', { title }), stored('Hạn nộp mới là {dueAt}. Lý do: {why}', { dueAt, why }));
      }
    });
  }

  removeRequirement(id: string) {
    return this.db.write(async (tx) => {
      const { planId, title } = found(await tx.evidenceRequirement.findUnique({ where: { id } }));
      await lockPlan(tx, planId, ['DRAFT']);
      // The form itself stays in the document list.
      await tx.document.updateMany({ where: { requirementId: id }, data: { requirementId: null } });
      await tx.evidenceRequirement.delete({ where: { id } });
      await audit(tx, 'requirement.delete', stored('Xóa hạng mục {title}', { title }), { planId, entityId: id });
    });
  }

  private async checkTitle(tx: Db, planId: string, title: string, exceptId?: string) {
    if (await tx.evidenceRequirement.findFirst({ where: { planId, title, id: { not: exceptId } } })) duplicate(t('Hạng mục này đã có trong kế hoạch.'));
  }
}
