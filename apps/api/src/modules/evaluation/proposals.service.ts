import { Injectable } from '@nestjs/common';
import type { ProposalForm, ProposalSide } from '@edupractic/contract';
import { acts, currentUser } from '../../common/context.ts';
import { found, rule } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { finalScore, gradeFor } from '../../common/score.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { person, personName } from '../../db/rows.ts';
import { getEnrollment, lockEnrollments, lockPlan, supervises } from '../../db/scope.ts';
import type { ProposalDto } from './evaluation.dto.ts';

/** BR-33. The lecturer sums up both forms and proposes a grade. The result itself is still worked out by the server (BR-19). */
@Injectable()
export class ProposalsService {
  constructor(private readonly db: PrismaService) {}

  form(enrollmentId: string): Promise<ProposalForm> {
    return this.read(this.db, enrollmentId);
  }

  private async read(db: Db, enrollmentId: string): Promise<ProposalForm> {
    const { plan, group, status } = await getEnrollment(db, enrollmentId);
    const forms = await db.evaluation.findMany({ where: { enrollmentId } });
    const levels = await db.gradeLevel.findMany({ where: { planId: plan.id }, orderBy: { minScore: 'desc' } });
    const proposal = await db.gradeProposal.findUnique({ where: { enrollmentId }, include: { gradeLevel: true, proposedBy: person } });
    const result = await db.enrollmentResult.findUnique({ where: { enrollmentId }, select: { status: true } });
    const side = (kind: 'LECTURER' | 'MENTOR'): ProposalSide => {
      const form = forms.find((row) => row.evaluatorKind === kind);
      // A form that is still being filled in says nothing yet.
      return form?.status === 'SUBMITTED' ? { status: 'SUBMITTED', score: Number(form.totalScore), comment: form.comment } : { status: form?.status ?? 'NOT_STARTED', score: null, comment: null };
    };
    const [lecturer, mentor] = [side('LECTURER'), side('MENTOR')];
    const [lecturerWeight, mentorWeight] = [plan.lecturerWeight ?? 0, plan.mentorWeight ?? 0];
    const isOwnFormOpen = acts('LECTURER') && lecturerWeight > 0 && lecturer.status !== 'SUBMITTED';
    const isComplete = (lecturerWeight === 0 || lecturer.status === 'SUBMITTED') && (mentorWeight === 0 || mentor.status === 'SUBMITTED');
    const total = isComplete && lecturerWeight + mentorWeight === 100 ? finalScore(lecturer.score, mentor.score, lecturerWeight, mentorWeight) : null;
    const scale = levels.map(({ id, label, minScore }) => ({ id, label, minScore: Number(minScore) }));
    return {
      lecturer, mentor: isOwnFormOpen ? { ...mentor, score: null, comment: null } : mentor, lecturerWeight, mentorWeight, finalScore: total,
      suggestedGradeId: total === null ? null : (gradeFor(total, scale)?.id ?? null), gradeLevels: scale.map(({ id, label }) => ({ id, label })),
      proposal: proposal && {
        gradeLevelId: proposal.gradeLevelId, gradeLabel: proposal.gradeLevel.label, note: proposal.note, by: personName(proposal.proposedBy), at: proposal.proposedAt.toISOString(),
      },
      canPropose: total !== null && supervises(group, 'LECTURER') && plan.status === 'PUBLISHED' && status === 'CONFIRMED' && !result,
    };
  }

  save(enrollmentId: string, { gradeLevelId, note }: ProposalDto) {
    return this.db.write(async (tx) => {
      const { planId, student } = await getEnrollment(tx, enrollmentId);
      await lockPlan(tx, planId, ['PUBLISHED']);
      await lockEnrollments(tx, [enrollmentId]);
      if (!(await this.read(tx, enrollmentId)).canPropose) rule(t('Chỉ đề xuất xếp loại khi đã nộp đủ phiếu đánh giá và chưa tổng hợp kết quả.'));
      const { label } = found(await tx.gradeLevel.findFirst({ where: { id: gradeLevelId, planId } }));
      const fields = { gradeLevelId, note, proposedById: currentUser().id, proposedAt: new Date() };
      await tx.gradeProposal.upsert({ where: { enrollmentId }, create: { enrollmentId, planId, ...fields }, update: fields });
      await audit(tx, 'proposal.save', stored('Đề xuất xếp loại {grade} cho {name}', { grade: label, name: student.user.fullName }), { planId, entityId: enrollmentId, reason: note });
    });
  }
}
