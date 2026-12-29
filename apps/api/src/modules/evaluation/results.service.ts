import { Injectable } from '@nestjs/common';
import type { Paged, ResultRow, ResultVersion, StudentResult } from '@edupractic/contract';
import { statusCell } from '../../common/cells.ts';
import { acts, context, currentUser } from '../../common/context.ts';
import { notFound, rule, stateChanged } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { finalScore, gradeFor, letterFor } from '../../common/score.ts';
import { missingEvidence } from '../../db/figures.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { active, identityRow, person, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, isOffice, lockEnrollments, lockPlan } from '../../db/scope.ts';
import type { Evaluation, InternshipPlan } from '../../generated/prisma/client.ts';
import type { ResultStatus, SubmissionStatus, SupervisorKind } from '../../generated/prisma/enums.ts';
import type { ResultsExportQuery, ResultsQuery } from './evaluation.dto.ts';

const numberOrNull = (value: unknown) => (value === null || value === undefined ? null : Number(value));
const formCell = (form: Evaluation | undefined) => ({ id: form?.id ?? null, status: form?.status ?? ('NOT_STARTED' as const), score: numberOrNull(form?.totalScore) });
const formOf = (forms: Evaluation[], kind: SupervisorKind) => forms.find((form) => form.evaluatorKind === kind);
/** BR-33: the lecturer of the group or the office. Checked here too, because the permission matrix can be edited. */
const decides = () => { if (!acts('MANAGER', 'LECTURER')) rule(t('Chỉ giảng viên phụ trách hoặc cán bộ quản lý được quyết định công bố kết quả.')); };

/** Works out the result as soon as every form that counts is in (BR-18, BR-19). Call it with the enrollment locked. */
export async function settle(tx: Db, plan: InternshipPlan, enrollmentId: string) {
  const forms = await tx.evaluation.findMany({ where: { enrollmentId, status: 'SUBMITTED' } });
  const [lecturerWeight, mentorWeight] = [plan.lecturerWeight!, plan.mentorWeight!];
  const [lecturerScore, mentorScore] = [numberOrNull(formOf(forms, 'LECTURER')?.totalScore), numberOrNull(formOf(forms, 'MENTOR')?.totalScore)];
  if ((lecturerWeight > 0 && lecturerScore === null) || (mentorWeight > 0 && mentorScore === null)) return;
  const total = finalScore(lecturerScore, mentorScore, lecturerWeight, mentorWeight);
  const levels = (await tx.gradeLevel.findMany({ where: { planId: plan.id } })).map((g) => ({ id: g.id, minScore: Number(g.minScore) }));
  // A plan cannot be submitted without a level that starts at 0, so there is always one.
  await tx.enrollmentResult.create({ data: { planId: plan.id, enrollmentId, lecturerScore, mentorScore, finalScore: total, gradeLevelId: gradeFor(total, levels)!.id, aggregatedById: currentUser().id } });
}

@Injectable()
export class ResultsService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: ResultsQuery): Promise<Paged<ResultRow>> {
    const plan = await getPlan(this.db, planId);
    const [required, records] = await Promise.all([
      this.db.evidenceRequirement.findMany({ where: { planId: plan.id, isMandatory: true }, orderBy: { dueAt: 'asc' }, select: { id: true, title: true } }),
      this.db.enrollment.findMany({
        where: { planId: plan.id, ...active },
        include: {
          ...studentIdentity, evaluations: true, result: { include: { gradeLevel: true } },
          submissions: { where: { status: { in: ['SUBMITTED', 'CONFIRMED'] }, requirement: { isMandatory: true } }, select: { requirementId: true, status: true } },
        },
        orderBy: { student: { studentCode: 'asc' } },
      }),
    ]);
    const evidence = (submissions: { requirementId: string; status: SubmissionStatus }[]): Pick<ResultRow, 'evidence' | 'missingEvidence'> => {
      const missing = required.filter(({ id }) => !submissions.some((row) => row.requirementId === id && row.status === 'CONFIRMED')).map(({ title }) => title);
      return { evidence: submissions.some((row) => row.status === 'SUBMITTED') ? 'WAITING' : missing.length ? 'MISSING' : 'COMPLETE', missingEvidence: missing };
    };
    const rows = records.map<ResultRow>((e) => ({
      ...identityRow(e), lecturerForm: formCell(formOf(e.evaluations, 'LECTURER')), mentorForm: formCell(formOf(e.evaluations, 'MENTOR')),
      finalScore: numberOrNull(e.result?.finalScore), ...(e.result ? letterFor(Number(e.result.finalScore)) : { letter: null, point: null }), gradeLabel: e.result?.gradeLevel.label ?? null,
      status: e.result?.status ?? 'NONE', holdReason: e.result?.holdReason ?? null, ...evidence(e.submissions),
    }));
    const data = rows.filter((row) => !query.status || row.status === query.status);
    return { ...page(query, data, (row) => [row.studentCode, row.fullName, row.groupName, row.gradeLabel]), counts: countBy(rows, (row) => row.status) };
  }

  async exportList(planId: string, query: ResultsExportQuery) {
    const plan = await getPlan(this.db, planId);
    const listed = await this.list(plan.id, { ...query, page: 1, pageSize: 5000 });
    const rows = [...listed.data];
    for (let pageNo = 2; rows.length < listed.meta.total; pageNo++) rows.push(...(await this.list(plan.id, { ...query, page: pageNo, pageSize: 5000 })).data);
    const picked = pickRows(query, rows, (row) => row.enrollmentId);
    return deliver(this.db, {
      title: `Bảng điểm ${plan.code}`, kind: 'Kết quả', fileName: 'Bang-diem', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Điểm giảng viên', kind: 'score' }, { header: 'Điểm cơ sở', kind: 'score' }, { header: 'Điểm cuối', kind: 'score' }, { header: 'Điểm chữ', kind: 'text' }, { header: 'Thang 4', kind: 'score' },
        { header: 'Xếp loại', kind: 'text' }, { header: 'Công bố', kind: 'text' }, { header: 'Lý do tạm giữ', kind: 'text' },
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, row.groupName, row.lecturerForm.score, row.mentorForm.score, row.finalScore, row.letter, row.point, row.gradeLabel, statusCell('result', row.status), row.holdReason]),
    });
  }

  /** Locks the results of these students. One that is out of scope looks missing, and one that has moved on is refused. */
  private async lockResults(tx: Db, planId: string, statuses: ResultStatus[], ids?: string[]) {
    const inScope = { AND: [{ planId, ...(ids ? { id: { in: ids } } : {}) }, enrollmentScope()] };
    if (ids && (await tx.enrollment.count({ where: inScope })) < new Set(ids).size) notFound();
    const where = { planId, status: { in: statuses }, enrollment: inScope };
    await lockEnrollments(tx, (await tx.enrollmentResult.findMany({ where, select: { enrollmentId: true } })).map((r) => r.enrollmentId));
    const rows = await tx.enrollmentResult.findMany({
      where, orderBy: { enrollment: { student: { studentCode: 'asc' } } },
      include: {
        gradeLevel: true,
        enrollment: { include: { student: { include: { user: true } }, submissions: { where: { status: 'SUBMITTED', requirement: { isMandatory: true } }, select: { id: true } } } },
      },
    });
    if (ids && rows.length < new Set(ids).size) stateChanged();
    return rows;
  }

  /**
   * BR-20: passing needs a passing grade and every mandatory item confirmed.
   * A student whose mandatory evidence still waits for a decision is left out, because that decision could change the outcome.
   * A result on hold is published only when it is chosen by name (BR-33).
   */
  publish(planId: string, enrollmentIds?: string[]) {
    decides();
    return this.db.write(async (tx) => {
      const plan = await lockPlan(tx, planId, ['PUBLISHED']);
      const waiting = await this.lockResults(tx, planId, enrollmentIds ? ['AGGREGATED', 'HELD'] : ['AGGREGATED'], enrollmentIds);
      if (waiting.length === 0) rule(t('Chưa có kết quả nào chờ công bố.'));
      const ready = waiting.filter((r) => r.enrollment.submissions.length === 0);
      const undecided = waiting.filter((r) => r.enrollment.submissions.length > 0).map((r) => r.enrollment.student.user.fullName);
      if (ready.length === 0) rule(t('Chưa công bố được vì còn minh chứng bắt buộc đang chờ duyệt: {list}.', { list: undecided.join(', ') }));
      const outcomes = { COMPLETED: [] as string[], NOT_COMPLETED: [] as string[] };
      for (const { enrollmentId, gradeLevel } of ready) {
        const hasPassed = gradeLevel.isPassing && (await missingEvidence(tx, planId, enrollmentId)).length === 0;
        outcomes[hasPassed ? 'COMPLETED' : 'NOT_COMPLETED'].push(enrollmentId);
      }
      const ids = ready.map((r) => r.enrollmentId);
      await tx.enrollmentResult.updateMany({ where: { enrollmentId: { in: ids } }, data: { status: 'PUBLISHED', publishedAt: new Date(), holdReason: null } });
      for (const status of ['COMPLETED', 'NOT_COMPLETED'] as const) await tx.enrollment.updateMany({ where: { id: { in: outcomes[status] } }, data: { status } });
      await audit(tx, 'result.publish', stored('Công bố kết quả của {count} sinh viên', { count: ready.length }), { planId, after: outcomes });
      await notify(tx, ready.map((r) => r.enrollment.studentId), stored('Kết quả kiến tập đã được công bố'),
        stored('Bạn có thể xem kết quả {name} trong mục Đánh giá & kết quả.', { name: plan.name }));
      return { published: ready.length, undecided };
    });
  }

  /** BR-33. The score stays as it is. The student only sees that nothing is published yet; the reason is for the office. */
  hold(planId: string, enrollmentIds: string[], why: string) {
    decides();
    return this.db.write(async (tx) => {
      await lockPlan(tx, planId, ['PUBLISHED']);
      const ids = (await this.lockResults(tx, planId, ['AGGREGATED'], enrollmentIds)).map((r) => r.enrollmentId);
      await tx.enrollmentResult.updateMany({ where: { enrollmentId: { in: ids } }, data: { status: 'HELD', holdReason: why } });
      await audit(tx, 'result.hold', stored('Tạm giữ kết quả của {count} sinh viên', { count: ids.length }), { planId, reason: why, after: { enrollmentIds: ids } });
      return { held: ids.length };
    });
  }

  /** The student sees a published result only, and the mentor none at all. The office and the lecturer also see one that is not published yet. */
  async ofStudent(enrollmentId: string): Promise<StudentResult> {
    const { plan, status: outcome } = await getEnrollment(this.db, enrollmentId);
    const result = await this.db.enrollmentResult.findUnique({ where: { enrollmentId }, include: { gradeLevel: true } });
    const history = isOffice() ? await this.history(enrollmentId) : [];
    const isVisible = context().role !== 'MENTOR' && (isOffice() || acts('LECTURER') || result?.status === 'PUBLISHED');
    if (!result || !isVisible) return { result: null, history };
    return {
      result: {
        lecturerScore: numberOrNull(result.lecturerScore), mentorScore: numberOrNull(result.mentorScore), lecturerWeight: plan.lecturerWeight!, mentorWeight: plan.mentorWeight!,
        finalScore: Number(result.finalScore), ...letterFor(Number(result.finalScore)), gradeLabel: result.gradeLevel.label, isPassing: result.gradeLevel.isPassing, outcome,
        missingEvidence: await missingEvidence(this.db, plan.id, enrollmentId), status: result.status, publishedAt: result.publishedAt?.toISOString() ?? null,
      },
      history,
    };
  }

  private async history(enrollmentId: string): Promise<ResultVersion[]> {
    const rows = await this.db.resultVersion.findMany({ where: { enrollmentId }, include: { gradeLevel: true, reopenedBy: person }, orderBy: { reopenedAt: 'desc' } });
    return rows.map((row) => ({
      id: row.id, lecturerScore: numberOrNull(row.lecturerScore), mentorScore: numberOrNull(row.mentorScore), finalScore: Number(row.finalScore),
      letter: letterFor(Number(row.finalScore)).letter, gradeLabel: row.gradeLevel.label, outcome: row.outcome,
      publishedAt: row.publishedAt.toISOString(), reopenedAt: row.reopenedAt.toISOString(), reopenedBy: row.reopenedBy.fullName, reason: row.reason,
    }));
  }

  /** BR-21. Takes back a published result. What the student saw is kept as a version, the student is told, and the result is on hold. */
  recall(enrollmentId: string, why: string) {
    decides();
    return this.db.write(async (tx) => {
      const { planId, plan, studentId, student } = await getEnrollment(tx, enrollmentId);
      await lockPlan(tx, planId, ['PUBLISHED']);
      await lockEnrollments(tx, [enrollmentId]);
      const result = (await tx.enrollmentResult.findUnique({ where: { enrollmentId } })) ?? stateChanged();
      if (result.status !== 'PUBLISHED') stateChanged();
      const { lecturerScore, mentorScore, finalScore: total, gradeLevelId, publishedAt } = result;
      // Read under the lock, because the outcome belongs to the version that is being replaced.
      const { status: outcome } = await tx.enrollment.findUniqueOrThrow({ where: { id: enrollmentId }, select: { status: true } });
      await tx.resultVersion.create({
        data: { enrollmentId, planId, lecturerScore, mentorScore, finalScore: total, gradeLevelId, outcome, publishedAt: publishedAt!, reopenedById: currentUser().id, reason: why },
      });
      await tx.enrollmentResult.update({ where: { enrollmentId }, data: { status: 'HELD', publishedAt: null, holdReason: why } });
      await tx.enrollment.update({ where: { id: enrollmentId }, data: { status: 'CONFIRMED' } });
      // The reason is written for the office, so the student is not shown it.
      await notify(tx, [studentId], stored('Kết quả kiến tập đang được xem xét lại'),
        stored('Kết quả {name} đã được thu hồi để rà soát. Bạn sẽ nhận thông báo khi có kết quả mới.', { name: plan.name }));
      await audit(tx, 'result.recall', stored('Thu hồi kết quả của {name}', { name: student.user.fullName }), {
        planId, entityId: enrollmentId, reason: why, before: { lecturerScore, mentorScore, finalScore: total, outcome },
      });
    });
  }
}
