import { Injectable } from '@nestjs/common';
import type { EvaluationForm, EvaluationRow, Paged } from '@edupractic/contract';
import { statusCell } from '../../common/cells.ts';
import { currentUser } from '../../common/context.ts';
import { found, rule, stateChanged } from '../../common/errors.ts';
import { formatNumber } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { sideScore } from '../../common/score.ts';
import { missingEvidence } from '../../db/figures.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { active, identityRow, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, lockEnrollments, lockPlan, supervisorKind } from '../../db/scope.ts';
import type { SupervisorKind } from '../../generated/prisma/enums.ts';
import type { EvaluationsExportQuery, EvaluationsQuery, ScoresDto } from './evaluation.dto.ts';

const weightOf = (plan: { lecturerWeight: number | null; mentorWeight: number | null }, kind: SupervisorKind) =>
  (kind === 'LECTURER' ? plan.lecturerWeight : plan.mentorWeight) ?? 0;
const scoreOrNull = (value: unknown) => (value === null || value === undefined ? null : Number(value));

/** Score forms. Each side fills in its own form and never sees the other one. */
@Injectable()
export class EvaluationService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: EvaluationsQuery): Promise<Paged<EvaluationRow>> {
    const plan = await getPlan(this.db, planId);
    const records = await this.db.enrollment.findMany({
      where: { AND: [{ planId: plan.id, ...active }, enrollmentScope()] },
      include: { ...studentIdentity, evaluations: { where: { evaluatorKind: supervisorKind(query.kind) } } }, orderBy: { student: { studentCode: 'asc' } },
    });
    const rows = records.map<EvaluationRow>((e) => ({ ...identityRow(e), status: e.evaluations[0]?.status ?? 'NOT_STARTED', totalScore: scoreOrNull(e.evaluations[0]?.totalScore) }));
    const data = rows.filter((row) => !query.status || row.status === query.status);
    return { ...page(query, data, (row) => [row.studentCode, row.fullName, row.groupName]), counts: countBy(rows, (row) => row.status) };
  }

  async exportList(planId: string, query: EvaluationsExportQuery) {
    const plan = await getPlan(this.db, planId);
    const listed = await this.list(plan.id, { ...query, page: 1, pageSize: 5000 });
    const rows = [...listed.data];
    for (let pageNo = 2; rows.length < listed.meta.total; pageNo++) rows.push(...(await this.list(plan.id, { ...query, page: pageNo, pageSize: 5000 })).data);
    const picked = pickRows(query, rows, (row) => row.enrollmentId);
    return deliver(this.db, {
      title: `Tiến độ chấm ${plan.code}`, kind: 'Phiếu đánh giá', fileName: 'Phieu-danh-gia', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Trạng thái phiếu', kind: 'text' }, { header: 'Điểm quy đổi', kind: 'score' },
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, row.groupName, statusCell('evaluation', row.status), row.totalScore]),
    });
  }

  async form(enrollmentId: string, kind?: SupervisorKind): Promise<EvaluationForm> {
    const evaluatorKind = supervisorKind(kind);
    await getEnrollment(this.db, enrollmentId);
    const enrollment = await this.db.enrollment.findUniqueOrThrow({
      where: { id: enrollmentId }, include: { ...studentIdentity, plan: true, evaluations: { where: { evaluatorKind }, include: { scores: true } } },
    });
    const { plan, planId, status } = enrollment;
    const form = enrollment.evaluations[0];
    const criteria = await this.db.evaluationCriterion.findMany({ where: { planId, evaluatorKind }, orderBy: { sortOrder: 'asc' } });
    return {
      ...identityRow(enrollment), evaluatorKind, status: form?.status ?? 'NOT_STARTED',
      criteria: criteria.map(({ id, name, maxScore }) => ({
        id, evaluatorKind, name, maxScore: Number(maxScore), score: scoreOrNull(form?.scores.find((s) => s.criterionId === id)?.score),
      })),
      totalScore: scoreOrNull(form?.totalScore), comment: form?.comment ?? null, submittedAt: form?.submittedAt?.toISOString() ?? null,
      canEdit: form?.status !== 'SUBMITTED' && status === 'CONFIRMED' && plan.status === 'PUBLISHED' && weightOf(plan, evaluatorKind) > 0,
      missingEvidence: await missingEvidence(this.db, planId, enrollmentId),
    };
  }

  save(enrollmentId: string, dto: ScoresDto) {
    return this.db.write(async (tx) => void (await this.saveDraft(tx, enrollmentId, dto)));
  }

  submit(enrollmentId: string, dto: ScoresDto) {
    return this.db.write(async (tx) => {
      const { formId, planId, name, criteria, scores } = await this.saveDraft(tx, enrollmentId, dto);
      const given = criteria.map((k) => scores.get(k.id) ?? rule(t('Vui lòng chấm đủ các tiêu chí trước khi nộp phiếu.')));
      const totalScore = sideScore(given, criteria.map((k) => Number(k.maxScore)));
      await tx.evaluation.update({ where: { id: formId }, data: { status: 'SUBMITTED', totalScore, submittedAt: new Date() } });
      await audit(tx, 'evaluation.submit', stored('Nộp phiếu đánh giá của {name}', { name }), { planId, entityId: formId, after: { totalScore, scores: Object.fromEntries(scores) } });
    });
  }

  private async saveDraft(tx: Db, enrollmentId: string, dto: ScoresDto) {
    const evaluatorKind = supervisorKind(dto.kind);
    const { planId } = await getEnrollment(tx, enrollmentId);
    const plan = await lockPlan(tx, planId, ['PUBLISHED']);
    await lockEnrollments(tx, [enrollmentId]);
    const { status, student } = await getEnrollment(tx, enrollmentId);
    if (status !== 'CONFIRMED') rule(t('Sinh viên này đã có kết quả hoặc đã rút khỏi đợt.'));
    if (weightOf(plan, evaluatorKind) === 0) rule(t('Kế hoạch này không dùng điểm của phía bạn.'));
    const form = await tx.evaluation.findUnique({ where: { enrollmentId_evaluatorKind: { enrollmentId, evaluatorKind } } });
    if (form?.status === 'SUBMITTED') stateChanged();

    const criteria = await tx.evaluationCriterion.findMany({ where: { planId, evaluatorKind }, orderBy: { sortOrder: 'asc' } });
    const scores = new Map<string, number>();
    for (const { id, name, maxScore } of criteria) {
      const value = dto.scores[id];
      if (value === null || value === undefined || value === '') continue;
      const score = Number(value);
      if (!(score >= 0 && score <= Number(maxScore))) rule(t('Điểm "{name}" phải từ 0 đến {max}.', { name, max: formatNumber(Number(maxScore)) }));
      if (Math.abs(score * 100 - Math.round(score * 100)) > 1e-6) rule(t('Điểm có tối đa hai chữ số thập phân.'));
      scores.set(id, score);
    }
    const fields = { comment: dto.comment, evaluatorId: currentUser().id };
    const { id: formId } = await tx.evaluation.upsert({
      where: { enrollmentId_evaluatorKind: { enrollmentId, evaluatorKind } }, create: { planId, enrollmentId, evaluatorKind, ...fields }, update: fields,
    });
    await tx.evaluationScore.deleteMany({ where: { evaluationId: formId } });
    await tx.evaluationScore.createMany({ data: [...scores].map(([criterionId, score]) => ({ evaluationId: formId, criterionId, planId, evaluatorKind, score })) });
    return { formId, planId, name: student.user.fullName, criteria, scores };
  }

  /** BR-21. The scores stay, so the evaluator only changes what was wrong. */
  reopen(formId: string, why: string) {
    return this.db.write(async (tx) => {
      const { planId, enrollmentId } = found(await tx.evaluation.findUnique({ where: { id: formId } }));
      await lockPlan(tx, planId, ['PUBLISHED']);
      await lockEnrollments(tx, [enrollmentId]);
      const form = await tx.evaluation.findUniqueOrThrow({ where: { id: formId }, include: { scores: true, enrollment: { include: { result: true, student: { include: { user: true } } } } } });
      if (form.status !== 'SUBMITTED') stateChanged();
      if (form.enrollment.result) rule(t('Sinh viên đã có kết quả tổng hợp. Hãy mở lại kết quả trước.'));
      await tx.evaluation.update({ where: { id: formId }, data: { status: 'DRAFT', totalScore: null, submittedAt: null } });
      // The proposed grade rested on the old scores.
      await tx.gradeProposal.deleteMany({ where: { enrollmentId } });
      const name = form.enrollment.student.user.fullName;
      await audit(tx, 'evaluation.reopen', stored('Mở lại phiếu đánh giá của {name}', { name }), {
        planId, entityId: formId, reason: why, before: { totalScore: form.totalScore, scores: Object.fromEntries(form.scores.map((s) => [s.criterionId, Number(s.score)])) },
      });
      await notify(tx, [form.evaluatorId], stored('Phiếu đánh giá được mở lại'), stored('Phiếu của {name} cần chấm lại. Lý do: {why}', { name, why }));
    });
  }
}
