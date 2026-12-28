import { Injectable } from '@nestjs/common';
import type { Paged, ResultRow, ResultVersion, StudentResult } from '@edupractic/contract';
import { statusCell } from '../../common/cells.ts';
import { currentUser } from '../../common/context.ts';
import { rule, stateChanged } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { finalScore, gradeFor, letterFor } from '../../common/score.ts';
import { missingEvidence } from '../../db/figures.ts';
import { audit, notify } from '../../db/log.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { active, identityRow, person, studentIdentity } from '../../db/rows.ts';
import { getEnrollment, getPlan, isOffice, lockEnrollments, lockPlan } from '../../db/scope.ts';
import type { Evaluation } from '../../generated/prisma/client.ts';
import type { SupervisorKind } from '../../generated/prisma/enums.ts';
import type { ResultsExportQuery, ResultsQuery } from './evaluation.dto.ts';

const numberOrNull = (value: unknown) => (value === null || value === undefined ? null : Number(value));
const formCell = (form: Evaluation | undefined) => ({ id: form?.id ?? null, status: form?.status ?? ('NOT_STARTED' as const), score: numberOrNull(form?.totalScore) });
const formOf = (forms: Evaluation[], kind: SupervisorKind) => forms.find((form) => form.evaluatorKind === kind);

@Injectable()
export class ResultsService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: ResultsQuery): Promise<Paged<ResultRow>> {
    const plan = await getPlan(this.db, planId);
    const records = await this.db.enrollment.findMany({
      where: { planId: plan.id, ...active },
      include: { ...studentIdentity, evaluations: true, result: { include: { gradeLevel: true } }, proposal: { include: { gradeLevel: true } } },
      orderBy: { student: { studentCode: 'asc' } },
    });
    const rows = records.map<ResultRow>((e) => ({
      ...identityRow(e), lecturerForm: formCell(formOf(e.evaluations, 'LECTURER')), mentorForm: formCell(formOf(e.evaluations, 'MENTOR')),
      finalScore: numberOrNull(e.result?.finalScore), ...(e.result ? letterFor(Number(e.result.finalScore)) : { letter: null, point: null }), gradeLabel: e.result?.gradeLevel.label ?? null,
      proposedGrade: e.proposal?.gradeLevel.label ?? null, status: e.result?.status ?? 'NONE',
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
        { header: 'Giảng viên đề xuất', kind: 'text' }, { header: 'Xếp loại', kind: 'text' }, { header: 'Công bố', kind: 'text' },
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, row.groupName, row.lecturerForm.score, row.mentorForm.score, row.finalScore, row.letter, row.point, row.proposedGrade, row.gradeLabel, statusCell('result', row.status)]),
    });
  }

  /** Works out the final score of every student whose forms are complete (BR-18, BR-19). The others are reported by name. */
  aggregate(planId: string) {
    return this.db.write(async (tx) => {
      const plan = await lockPlan(tx, planId, ['PUBLISHED']);
      const waiting = { planId, status: 'CONFIRMED', result: null } as const;
      await lockEnrollments(tx, (await tx.enrollment.findMany({ where: waiting, select: { id: true } })).map((e) => e.id));
      const pending = await tx.enrollment.findMany({ where: waiting, include: { evaluations: true, student: { include: { user: true } } }, orderBy: { student: { studentCode: 'asc' } } });
      const levels = (await tx.gradeLevel.findMany({ where: { planId } })).map((g) => ({ id: g.id, minScore: Number(g.minScore) }));
      const [lecturerWeight, mentorWeight] = [plan.lecturerWeight!, plan.mentorWeight!];

      const missing: string[] = [];
      const data = [];
      for (const { id, evaluations, student } of pending) {
        const scoreOf = (kind: SupervisorKind) => {
          const form = formOf(evaluations, kind);
          return form?.status === 'SUBMITTED' ? numberOrNull(form.totalScore) : null;
        };
        const [lecturerScore, mentorScore] = [scoreOf('LECTURER'), scoreOf('MENTOR')];
        if ((lecturerWeight > 0 && lecturerScore === null) || (mentorWeight > 0 && mentorScore === null)) {
          missing.push(student.user.fullName);
          continue;
        }
        const total = finalScore(lecturerScore, mentorScore, lecturerWeight, mentorWeight);
        // A plan cannot be submitted without a level that starts at 0, so there is always one.
        data.push({ planId, enrollmentId: id, lecturerScore, mentorScore, finalScore: total, gradeLevelId: gradeFor(total, levels)!.id, aggregatedById: currentUser().id });
      }
      if (data.length) {
        await tx.enrollmentResult.createMany({ data });
        await audit(tx, 'result.aggregate', stored('Tổng hợp kết quả của {count} sinh viên', { count: data.length }), { planId, after: { enrollmentIds: data.map((r) => r.enrollmentId) } });
      }
      return { created: data.length, missing };
    });
  }

  /**
   * BR-20: passing needs a passing grade and every mandatory item confirmed.
   * A student whose mandatory evidence still waits for a decision is left out, because that decision could change the outcome.
   */
  publish(planId: string) {
    return this.db.write(async (tx) => {
      const plan = await lockPlan(tx, planId, ['PUBLISHED']);
      const waiting = { planId, status: 'AGGREGATED' } as const;
      await lockEnrollments(tx, (await tx.enrollmentResult.findMany({ where: waiting, select: { enrollmentId: true } })).map((r) => r.enrollmentId));
      const aggregated = await tx.enrollmentResult.findMany({
        where: waiting, orderBy: { enrollment: { student: { studentCode: 'asc' } } },
        include: {
          gradeLevel: true,
          enrollment: { include: { student: { include: { user: true } }, submissions: { where: { status: 'SUBMITTED', requirement: { isMandatory: true } }, select: { id: true } } } },
        },
      });
      if (aggregated.length === 0) rule(t('Chưa có kết quả nào chờ công bố.'));
      const ready = aggregated.filter((r) => r.enrollment.submissions.length === 0);
      const undecided = aggregated.filter((r) => r.enrollment.submissions.length > 0).map((r) => r.enrollment.student.user.fullName);
      if (ready.length === 0) rule(t('Chưa công bố được vì còn minh chứng bắt buộc đang chờ duyệt: {list}.', { list: undecided.join(', ') }));
      const outcomes = { COMPLETED: [] as string[], NOT_COMPLETED: [] as string[] };
      for (const { enrollmentId, gradeLevel } of ready) {
        const hasPassed = gradeLevel.isPassing && (await missingEvidence(tx, planId, enrollmentId)).length === 0;
        outcomes[hasPassed ? 'COMPLETED' : 'NOT_COMPLETED'].push(enrollmentId);
      }
      const ids = ready.map((r) => r.enrollmentId);
      await tx.enrollmentResult.updateMany({ where: { enrollmentId: { in: ids } }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
      for (const status of ['COMPLETED', 'NOT_COMPLETED'] as const) await tx.enrollment.updateMany({ where: { id: { in: outcomes[status] } }, data: { status } });
      await audit(tx, 'result.publish', stored('Công bố kết quả của {count} sinh viên', { count: ready.length }), { planId, after: outcomes });
      await notify(tx, ready.map((r) => r.enrollment.studentId), stored('Kết quả kiến tập đã được công bố'),
        stored('Bạn có thể xem kết quả {name} trong mục Đánh giá & kết quả.', { name: plan.name }));
      return { published: ready.length, undecided };
    });
  }

  /** Lecturers, mentors and students see a result only after it is published, and never an earlier version. */
  async ofStudent(enrollmentId: string): Promise<StudentResult> {
    const { plan, status: outcome } = await getEnrollment(this.db, enrollmentId);
    const result = await this.db.enrollmentResult.findUnique({ where: { enrollmentId }, include: { gradeLevel: true } });
    const history = isOffice() ? await this.history(enrollmentId) : [];
    if (!result || (!isOffice() && result.status !== 'PUBLISHED')) return { result: null, history };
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

  /** BR-21. A result the student has already seen is kept as a version, and the student is told. */
  reopen(enrollmentId: string, why: string) {
    return this.db.write(async (tx) => {
      const { planId, plan, studentId, student } = await getEnrollment(tx, enrollmentId);
      await lockPlan(tx, planId, ['PUBLISHED']);
      await lockEnrollments(tx, [enrollmentId]);
      const result = (await tx.enrollmentResult.findUnique({ where: { enrollmentId } })) ?? stateChanged();
      await tx.enrollmentResult.delete({ where: { enrollmentId } });
      const { lecturerScore, mentorScore, finalScore: total, gradeLevelId, status, publishedAt } = result;
      if (status === 'PUBLISHED') {
        // Read under the lock, because the outcome belongs to the version that is being replaced.
        const { status: outcome } = await tx.enrollment.findUniqueOrThrow({ where: { id: enrollmentId }, select: { status: true } });
        await tx.resultVersion.create({
          data: { enrollmentId, planId, lecturerScore, mentorScore, finalScore: total, gradeLevelId, outcome, publishedAt: publishedAt!, reopenedById: currentUser().id, reason: why },
        });
        await tx.enrollment.update({ where: { id: enrollmentId }, data: { status: 'CONFIRMED' } });
        // The reason is written for the office, so the student is not shown it.
        await notify(tx, [studentId], stored('Kết quả kiến tập đang được xem xét lại'),
          stored('Kết quả {name} đã được mở lại để rà soát. Bạn sẽ nhận thông báo khi có kết quả mới.', { name: plan.name }));
      }
      await audit(tx, 'result.reopen', stored('Mở lại kết quả của {name}', { name: student.user.fullName }), {
        planId, entityId: enrollmentId, reason: why, before: { lecturerScore, mentorScore, finalScore: total, status },
      });
    });
  }
}
