import { Injectable } from '@nestjs/common';
import type { EvaluationBoard, EvaluationForm, EvaluationRow, ScoreSide, ScoreState } from '@edupractic/contract';
import { statusCell } from '../../common/cells.ts';
import { currentUser } from '../../common/context.ts';
import { fail, found, rule, stateChanged } from '../../common/errors.ts';
import { formatNumber } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { letterFor, sideScore } from '../../common/score.ts';
import { missingEvidence } from '../../db/figures.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { active, identityRow, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, lockEnrollments, lockPlan, supervisorKind } from '../../db/scope.ts';
import type { Evaluation } from '../../generated/prisma/client.ts';
import type { SupervisorKind } from '../../generated/prisma/enums.ts';
import type { EvaluationsExportQuery, EvaluationsQuery, ScoresDto } from './evaluation.dto.ts';
import { settle } from './results.service.ts';

const weightOf = (plan: { lecturerWeight: number | null; mentorWeight: number | null }, kind: SupervisorKind) =>
  (kind === 'LECTURER' ? plan.lecturerWeight : plan.mentorWeight) ?? 0;
const versionOf = (form: { updatedAt: Date } | null | undefined) => form?.updatedAt.toISOString() ?? null;
const scoreOrNull = (value: unknown) => (value === null || value === undefined ? null : Number(value));

/** The school's side as the lecturer may see it: scored independently, so it opens once the lecturer's own form is in. */
function mentorSide(form: Evaluation | undefined, isOwnFormOpen: boolean): ScoreSide {
  if (form?.status !== 'SUBMITTED' || isOwnFormOpen) return { status: form?.status ?? 'NOT_STARTED', score: null, comment: null };
  return { status: 'SUBMITTED', score: Number(form.totalScore), comment: form.comment };
}

/** Score forms. Each side fills in its own form. The lecturer also sees the result, the mentor only their own score. */
@Injectable()
export class EvaluationService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: EvaluationsQuery): Promise<EvaluationBoard> {
    const plan = await getPlan(this.db, planId);
    const evaluatorKind = supervisorKind(query.kind);
    const [criteria, required, records] = await Promise.all([
      this.db.evaluationCriterion.findMany({ where: { planId: plan.id, evaluatorKind }, orderBy: { sortOrder: 'asc' } }),
      this.db.evidenceRequirement.count({ where: { planId: plan.id, isMandatory: true } }),
      this.db.enrollment.findMany({
        where: { AND: [{ planId: plan.id, ...active, groupId: query.groupId ?? undefined }, enrollmentScope()] },
        include: {
          ...studentIdentity, evaluations: { include: { scores: true } }, result: { include: { gradeLevel: true } },
          submissions: { where: { status: { in: ['SUBMITTED', 'CONFIRMED'] }, requirement: { isMandatory: true } }, select: { status: true } },
        },
        orderBy: { student: { studentCode: 'asc' } },
      }),
    ]);
    const usesOwnForm = weightOf(plan, evaluatorKind) > 0;
    const rows = records.map<EvaluationRow>((e) => {
      const own = e.evaluations.find((form) => form.evaluatorKind === evaluatorKind);
      const status = own?.status ?? 'NOT_STARTED';
      const isLecturer = evaluatorKind === 'LECTURER';
      const { result } = e;
      const isOwnFormOpen = usesOwnForm && status !== 'SUBMITTED';
      const state: ScoreState = !isLecturer || isOwnFormOpen ? status : !result ? 'WAITING' : result.status === 'AGGREGATED' ? 'READY' : result.status;
      const confirmed = e.submissions.filter((row) => row.status === 'CONFIRMED').length;
      return {
        ...identityRow(e), status, state, totalScore: scoreOrNull(own?.totalScore), comment: own?.comment ?? null, version: versionOf(own),
        scores: Object.fromEntries(criteria.map(({ id }) => [id, scoreOrNull(own?.scores.find((s) => s.criterionId === id)?.score)])),
        canEdit: isOwnFormOpen && e.status === 'CONFIRMED' && plan.status === 'PUBLISHED',
        overall: isLecturer
          ? {
              mentor: mentorSide(e.evaluations.find((form) => form.evaluatorKind === 'MENTOR'), isOwnFormOpen),
              finalScore: scoreOrNull(result?.finalScore), letter: result ? letterFor(Number(result.finalScore)).letter : null, gradeLabel: result?.gradeLevel.label ?? null,
              holdReason: result?.holdReason ?? null,
              evidence: confirmed < e.submissions.length ? 'WAITING' : confirmed < required ? 'MISSING' : 'COMPLETE',
            }
          : null,
      };
    });
    const data = rows.filter((row) => !query.status || row.state === query.status);
    return {
      ...page(query, data, (row) => [row.studentCode, row.fullName, row.groupName]), counts: countBy(rows, (row) => row.state),
      criteria: criteria.map(({ id, name, maxScore }) => ({ id, evaluatorKind, name, maxScore: Number(maxScore) })),
      lecturerWeight: weightOf(plan, 'LECTURER'), mentorWeight: weightOf(plan, 'MENTOR'),
    };
  }

  async exportList(planId: string, query: EvaluationsExportQuery) {
    const plan = await getPlan(this.db, planId);
    const listed = await this.list(plan.id, { ...query, page: 1, pageSize: 5000 });
    const rows = [...listed.data];
    for (let pageNo = 2; rows.length < listed.meta.total; pageNo++) rows.push(...(await this.list(plan.id, { ...query, page: pageNo, pageSize: 5000 })).data);
    const picked = pickRows(query, rows, (row) => row.enrollmentId);
    const isLecturer = supervisorKind(query.kind) === 'LECTURER';
    return deliver(this.db, {
      title: `Tiến độ chấm ${plan.code}`, kind: 'Phiếu đánh giá', fileName: 'Phieu-danh-gia', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Trạng thái phiếu', kind: 'text' }, { header: 'Điểm quy đổi', kind: 'score' },
        ...(isLecturer
          ? [{ header: 'Điểm cơ sở', kind: 'score' } as const, { header: 'Tổng kết', kind: 'score' } as const, { header: 'Xếp loại', kind: 'text' } as const, { header: 'Công bố', kind: 'text' } as const]
          : []),
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, row.groupName, statusCell('evaluation', row.status), row.totalScore,
        ...(row.overall ? [row.overall.mentor.score, row.overall.finalScore, row.overall.gradeLabel, statusCell('score', row.state)] : [])]),
    });
  }

  async form(enrollmentId: string, kind?: SupervisorKind): Promise<EvaluationForm> {
    const evaluatorKind = supervisorKind(kind);
    await getEnrollment(this.db, enrollmentId);
    const enrollment = await this.db.enrollment.findUniqueOrThrow({
      where: { id: enrollmentId }, include: { ...studentIdentity, plan: true, evaluations: { include: { scores: true } } },
    });
    const { plan, planId, status } = enrollment;
    const form = enrollment.evaluations.find((row) => row.evaluatorKind === evaluatorKind);
    const mentor = enrollment.evaluations.find((row) => row.evaluatorKind === 'MENTOR');
    const criteria = await this.db.evaluationCriterion.findMany({ where: { planId, evaluatorKind }, orderBy: { sortOrder: 'asc' } });
    return {
      ...identityRow(enrollment), planId, evaluatorKind, status: form?.status ?? 'NOT_STARTED',
      criteria: criteria.map(({ id, name, maxScore }) => ({
        id, evaluatorKind, name, maxScore: Number(maxScore), score: scoreOrNull(form?.scores.find((s) => s.criterionId === id)?.score),
      })),
      totalScore: scoreOrNull(form?.totalScore), comment: form?.comment ?? null, version: versionOf(form), submittedAt: form?.submittedAt?.toISOString() ?? null,
      canEdit: form?.status !== 'SUBMITTED' && status === 'CONFIRMED' && plan.status === 'PUBLISHED' && weightOf(plan, evaluatorKind) > 0,
      missingEvidence: await missingEvidence(this.db, planId, enrollmentId),
      mentor: evaluatorKind === 'LECTURER' && weightOf(plan, 'MENTOR') > 0 ? mentorSide(mentor, weightOf(plan, 'LECTURER') > 0 && form?.status !== 'SUBMITTED') : null,
    };
  }

  save(enrollmentId: string, dto: ScoresDto) {
    return this.db.write(async (tx) => ({ version: (await this.saveDraft(tx, enrollmentId, dto)).version }));
  }

  submit(enrollmentId: string, dto: ScoresDto) {
    return this.db.write(async (tx) => {
      const { formId, plan, planId, name, criteria, scores } = await this.saveDraft(tx, enrollmentId, dto);
      const given = criteria.map((k) => scores.get(k.id) ?? rule(t('Vui lòng chấm đủ các tiêu chí trước khi nộp phiếu.')));
      const totalScore = sideScore(given, criteria.map((k) => Number(k.maxScore)));
      await tx.evaluation.update({ where: { id: formId }, data: { status: 'SUBMITTED', totalScore, submittedAt: new Date() } });
      await audit(tx, 'evaluation.submit', stored('Nộp phiếu đánh giá của {name}', { name }), { planId, entityId: formId, after: { totalScore, scores: Object.fromEntries(scores) } });
      await settle(tx, plan, enrollmentId);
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
    // A save replaces every score, so a screen that has not seen the latest ones may not save.
    if (dto.version !== undefined && dto.version !== versionOf(form)) fail(409, 'STATE_CHANGED', t('Phiếu này vừa được lưu ở nơi khác. Hãy kiểm tra lại điểm rồi lưu lần nữa.'));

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
    const saved = await tx.evaluation.upsert({
      where: { enrollmentId_evaluatorKind: { enrollmentId, evaluatorKind } }, create: { planId, enrollmentId, evaluatorKind, ...fields }, update: fields,
    });
    const formId = saved.id;
    await tx.evaluationScore.deleteMany({ where: { evaluationId: formId } });
    await tx.evaluationScore.createMany({ data: [...scores].map(([criterionId, score]) => ({ evaluationId: formId, criterionId, planId, evaluatorKind, score })) });
    return { formId, version: versionOf(saved), plan, planId, name: student.user.fullName, criteria, scores };
  }

  /** BR-21. The office only, so whoever publishes cannot quietly change a score. The scores stay, so the evaluator only changes what was wrong. */
  reopen(formId: string, why: string) {
    return this.db.write(async (tx) => {
      const { planId, enrollmentId } = found(await tx.evaluation.findUnique({ where: { id: formId } }));
      await lockPlan(tx, planId, ['PUBLISHED']);
      await lockEnrollments(tx, [enrollmentId]);
      const form = await tx.evaluation.findUniqueOrThrow({ where: { id: formId }, include: { scores: true, enrollment: { include: { result: true, student: { include: { user: true } } } } } });
      if (form.status !== 'SUBMITTED') stateChanged();
      if (form.enrollment.result?.status === 'PUBLISHED') rule(t('Kết quả của sinh viên đã được công bố. Hãy thu hồi kết quả trước.'));
      // The result rested on the old scores. A new one is worked out when the form comes back.
      await tx.enrollmentResult.deleteMany({ where: { enrollmentId } });
      await tx.evaluation.update({ where: { id: formId }, data: { status: 'DRAFT', totalScore: null, submittedAt: null } });
      const name = form.enrollment.student.user.fullName;
      await audit(tx, 'evaluation.reopen', stored('Mở lại phiếu đánh giá của {name}', { name }), {
        planId, entityId: formId, reason: why, before: { totalScore: form.totalScore, scores: Object.fromEntries(form.scores.map((s) => [s.criterionId, Number(s.score)])) },
      });
      await notify(tx, [form.evaluatorId], stored('Phiếu đánh giá được mở lại'), stored('Phiếu của {name} cần chấm lại. Lý do: {why}', { name, why }));
    });
  }
}
