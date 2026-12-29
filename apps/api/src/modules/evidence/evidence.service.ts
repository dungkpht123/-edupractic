import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { EvidenceItem, EvidenceRow, EvidenceStatus, Items, Paged } from '@edupractic/contract';
import { statusCell, timeCell } from '../../common/cells.ts';
import { acts, currentUser } from '../../common/context.ts';
import { fail, found, rule, stateChanged } from '../../common/errors.ts';
import { formatDateTime } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { countBy, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { active, identityRow, nameOrNull, person, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, lockEnrollments, lockPlan, planScope, supervises } from '../../db/scope.ts';
import type { EnrollmentStatus, PlanStatus, SubmissionStatus } from '../../generated/prisma/enums.ts';
import type { EvidenceExportQuery, EvidenceQuery } from './evidence.dto.ts';
import { checkFile } from './file-type.ts';
import { StorageService } from './storage.service.ts';

export const MAX_FILES = 5;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** The newest attempt that the student did not recall. Attempts are sorted from new to old. */
const currentOf = <T extends { status: SubmissionStatus }>(attempts: T[]) => attempts.find((s) => s.status !== 'RECALLED');
const statusOf = (current: { status: SubmissionStatus } | undefined) => (current?.status ?? 'NOT_SUBMITTED') as EvidenceStatus;

/** Why a student cannot hand this item in. Null when they can, and for every other role. */
export function submitBlock(planStatus: PlanStatus, enrollmentStatus: EnrollmentStatus, grouped: boolean, current: SubmissionStatus | undefined, closed: boolean): string | null {
  if (!acts('STUDENT')) return null;
  if (planStatus === 'CLOSED' || planStatus === 'CANCELLED') return t('Đợt đã kết thúc');
  if (planStatus !== 'PUBLISHED') return t('Đợt chưa được công bố');
  if (enrollmentStatus === 'WITHDRAWN') return t('Bạn đã rút khỏi đợt');
  if (enrollmentStatus === 'COMPLETED' || enrollmentStatus === 'NOT_COMPLETED') return t('Đợt của bạn đã kết thúc');
  if (enrollmentStatus !== 'CONFIRMED') return t('Chưa được xác nhận tham gia');
  if (!grouped) return t('Chưa được xếp nhóm');
  if (current === 'SUBMITTED') return t('Đang chờ duyệt');
  if (current === 'CONFIRMED') return t('Đã xác nhận');
  if (closed) return t('Giảng viên đã đóng nhận bài');
  return null;
}
const isLate = (submittedAt: Date, dueAt: Date) => submittedAt > dueAt;

@Injectable()
export class EvidenceService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** One row for each student and requirement. */
  async list(planId: string, query: EvidenceQuery): Promise<Paged<EvidenceRow>> {
    const plan = await getPlan(this.db, planId);
    const [requirements, closures, enrollments] = await Promise.all([
      this.db.evidenceRequirement.findMany({ where: { planId: plan.id }, orderBy: { dueAt: 'asc' } }),
      this.db.submissionClosure.findMany({ where: { planId: plan.id } }),
      this.db.enrollment.findMany({
        where: { AND: [{ planId: plan.id, ...active }, enrollmentScope()] },
        include: { student: studentIdentity.student, group: true, submissions: { orderBy: { attemptNo: 'desc' } } }, orderBy: { student: { studentCode: 'asc' } },
      }),
    ]);
    const closed = new Set(closures.map((row) => `${row.groupId}:${row.requirementId}`));
    const rows = enrollments.flatMap((e) =>
      requirements.map<EvidenceRow>((r) => {
        const current = currentOf(e.submissions.filter((s) => s.requirementId === r.id));
        return {
          ...identityRow(e), requirementId: r.id, requirementTitle: r.title, isMandatory: r.isMandatory, reviewerKind: r.reviewerKind, dueAt: r.dueAt.toISOString(),
          status: statusOf(current), submissionId: current?.id ?? null, submittedAt: current?.submittedAt.toISOString() ?? null,
          isLate: !!current && isLate(current.submittedAt, r.dueAt), isClosed: closed.has(`${e.groupId}:${r.id}`),
          canReview: current?.status === 'SUBMITTED' && plan.status === 'PUBLISHED' && supervises(e.group, r.reviewerKind),
        };
      }));
    const data = rows.filter((row) =>
      (!query.status || row.status === query.status) && (!query.requirementId || row.requirementId === query.requirementId) && (!query.mine || row.canReview));
    return { ...page(query, data, (row) => [row.studentCode, row.fullName, row.requirementTitle, row.groupName]), counts: countBy(rows, (row) => row.status) };
  }

  async exportList(planId: string, query: EvidenceExportQuery) {
    const plan = await getPlan(this.db, planId);
    const listed = await this.list(plan.id, { ...query, page: 1, pageSize: 5000 });
    const rows = [...listed.data];
    for (let pageNo = 2; rows.length < listed.meta.total; pageNo++) rows.push(...(await this.list(plan.id, { ...query, page: pageNo, pageSize: 5000 })).data);
    const picked = pickRows(query, rows, (row) => `${row.enrollmentId}:${row.requirementId}`);
    return deliver(this.db, {
      title: `Hồ sơ minh chứng ${plan.code}`, kind: 'Minh chứng', fileName: 'Minh-chung', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Hạng mục', kind: 'text' }, { header: 'Bắt buộc', kind: 'text' }, { header: 'Hạn nộp', kind: 'text' },
        { header: 'Trạng thái', kind: 'text' }, { header: 'Nộp muộn', kind: 'text' },
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, row.groupName, row.requirementTitle, row.isMandatory ? 'Có' : 'Không', timeCell(row.dueAt), statusCell('evidence', row.status), row.isLate ? 'Có' : '']),
    });
  }

  /** Every attempt of one student. */
  async requirement(id: string): Promise<{ id: string; planId: string }> {
    return found(await this.db.evidenceRequirement.findFirst({ where: { id, plan: planScope() }, select: { id: true, planId: true } }));
  }

  async ofStudent(enrollmentId: string): Promise<Items<EvidenceItem>> {
    const enrollment = await getEnrollment(this.db, enrollmentId);
    const isOpen = enrollment.plan.status === 'PUBLISHED';
    const requirements = await this.db.evidenceRequirement.findMany({
      where: { planId: enrollment.planId }, orderBy: { dueAt: 'asc' },
      include: {
        submissions: { where: { enrollmentId }, orderBy: { attemptNo: 'desc' }, include: { reviewedBy: person, files: { orderBy: { id: 'asc' } } } },
        templates: { select: { id: true, title: true, originalName: true }, orderBy: { createdAt: 'asc' } },
        closures: { where: { groupId: enrollment.groupId ?? { in: [] } } },
      },
    });
    return {
      data: requirements.map((r) => {
        const current = currentOf(r.submissions);
        const isClosed = r.closures.length > 0;
        const blockedReason = submitBlock(enrollment.plan.status, enrollment.status, !!enrollment.groupId, current?.status, isClosed);
        return {
          id: r.id, title: r.title, description: r.description, dueAt: r.dueAt.toISOString(), isMandatory: r.isMandatory, reviewerKind: r.reviewerKind,
          current: statusOf(current), canReview: current?.status === 'SUBMITTED' && isOpen && supervises(enrollment.group, r.reviewerKind),
          canSubmit: acts('STUDENT') && blockedReason === null && (!current || current.status === 'NEEDS_REVISION'), blockedReason, isClosed, templates: r.templates,
          attempts: r.submissions.map((s) => ({
            id: s.id, requirementId: r.id, attemptNo: s.attemptNo, status: s.status, note: s.note, submittedAt: s.submittedAt.toISOString(),
            isLate: isLate(s.submittedAt, r.dueAt), reviewedBy: nameOrNull(s.reviewedBy), reviewedAt: s.reviewedAt?.toISOString() ?? null, reviewComment: s.reviewComment,
            files: s.files.map(({ id, originalName, sizeBytes, mimeType }) => ({ id, originalName, sizeBytes, mimeType })),
          })),
        };
      }),
    };
  }

  async submit(enrollmentId: string, requirementId: string, note: string | null, files: Express.Multer.File[]) {
    if (files.length === 0) rule(t('Vui lòng chọn ít nhất một tệp.'));
    if (files.length > MAX_FILES) rule(t('Mỗi lần nộp tối đa 5 tệp.'));
    const checked = files.map(checkFile);
    const keys: string[] = [];
    try {
      await this.db.write(async (tx) => {
        const { planId } = await getEnrollment(tx, enrollmentId);
        await lockPlan(tx, planId, ['PUBLISHED']);
        await lockEnrollments(tx, [enrollmentId]);
        const { status, group } = await getEnrollment(tx, enrollmentId);
        const requirement = found(await tx.evidenceRequirement.findFirst({ where: { id: requirementId, planId } }));
        if (status !== 'CONFIRMED' || !group) return rule(t('Bạn chưa được xếp nhóm hoặc đã kết thúc đợt kiến tập.'));
        const attempts = await tx.submission.findMany({ where: { enrollmentId, requirementId }, orderBy: { attemptNo: 'desc' } });
        const current = currentOf(attempts);
        if (current && current.status !== 'NEEDS_REVISION') stateChanged();
        if (await this.isClosed(tx, group.id, requirementId)) rule(t('Giảng viên đã đóng nhận {title}. Hãy liên hệ giảng viên nếu bạn cần nộp.', { title: requirement.title }));

        const records = [];
        for (const { content, originalName, mimeType } of checked) {
          const storageKey = await this.storage.save(content);
          keys.push(storageKey);
          records.push({ storageKey, originalName, mimeType, sizeBytes: content.length, sha256: createHash('sha256').update(content).digest('hex') });
        }
        const { id, submittedAt } = await tx.submission.create({
          data: { planId, enrollmentId, requirementId, attemptNo: (attempts[0]?.attemptNo ?? 0) + 1, note, files: { createMany: { data: records } } },
        });
        const who = { name: currentUser().fullName, title: requirement.title };
        await audit(tx, 'submission.create', stored('{name} nộp {title}', who), { planId, entityId: id });
        const reviewer = requirement.reviewerKind === 'LECTURER' ? group.lecturerId : group.mentorId;
        // BR-15: the lecturer hears about every late file, also when the school mentor reviews the item.
        if (isLate(submittedAt, requirement.dueAt)) {
          await notify(tx, [reviewer, group.lecturerId], stored('Có bài nộp trễ hạn'), stored('{name} nộp {title} trễ hạn. Hạn nộp là {dueAt}.', { ...who, dueAt: formatDateTime(requirement.dueAt) }));
        } else {
          await notify(tx, [reviewer], stored('Có minh chứng chờ duyệt'), stored('{name} đã nộp {title}.', who));
        }
      });
    } catch (error) {
      // The rows were rolled back, so the files would belong to nobody.
      await this.storage.remove(keys);
      throw error;
    }
  }

  confirm(id: string, comment: string | null) {
    return this.review(id, 'CONFIRMED', comment);
  }
  requestRevision(id: string, why: string) {
    return this.review(id, 'NEEDS_REVISION', why);
  }

  private review(id: string, status: 'CONFIRMED' | 'NEEDS_REVISION', comment: string | null) {
    return this.db.write(async (tx) => {
      const { planId, enrollmentId, requirement } = found(await tx.submission.findUnique({ where: { id }, include: { requirement: true } }));
      const enrollment = await this.lock(tx, planId, enrollmentId);
      if (!supervises(enrollment.group, requirement.reviewerKind)) fail(403, 'FORBIDDEN', t('Hạng mục này do phía khác phụ trách duyệt.'));
      // The student could not answer the request.
      if (status === 'NEEDS_REVISION' && await this.isClosed(tx, enrollment.groupId, requirement.id)) rule(t('Hạng mục này đã đóng nhận bài. Giảng viên cần mở lại trước khi yêu cầu bổ sung.'));
      const { count } = await tx.submission.updateMany({
        where: { id, status: 'SUBMITTED' }, data: { status, reviewComment: comment, reviewedById: currentUser().id, reviewedAt: new Date() },
      });
      if (count === 0) stateChanged();
      const { title } = requirement;
      const name = enrollment.student.user.fullName;
      if (status === 'CONFIRMED') {
        await audit(tx, 'submission.confirm', stored('Xác nhận {title} của {name}', { title, name }), { planId, entityId: id });
        await notify(tx, [enrollment.studentId], stored('Minh chứng đã được xác nhận'), stored('{title} của bạn đã được xác nhận.', { title }));
      } else {
        await audit(tx, 'submission.request-revision', stored('Yêu cầu bổ sung {title} của {name}', { title, name }), { planId, entityId: id, reason: comment });
        await notify(tx, [enrollment.studentId], stored('Minh chứng cần bổ sung'), stored('{title}: {why}', { title, why: comment! }));
      }
    });
  }

  recall(id: string) {
    return this.db.write(async (tx) => {
      const { planId, enrollmentId, requirementId } = found(await tx.submission.findUnique({ where: { id } }));
      const { groupId } = await this.lock(tx, planId, enrollmentId);
      if (await this.isClosed(tx, groupId, requirementId)) rule(t('Giảng viên đã đóng nhận bài nên không thu hồi được.'));
      const { count } = await tx.submission.updateMany({ where: { id, status: 'SUBMITTED' }, data: { status: 'RECALLED' } });
      if (count === 0) stateChanged();
      await audit(tx, 'submission.recall', stored('{name} thu hồi một lần nộp', { name: currentUser().fullName }), { planId, entityId: id });
    });
  }

  /** BR-34. */
  private async isClosed(tx: Db, groupId: string | null, requirementId: string) {
    return !!groupId && (await tx.submissionClosure.count({ where: { groupId, requirementId } })) > 0;
  }

  /** Out of scope answers 404, also when the submission itself exists. */
  private async lock(tx: Db, planId: string, enrollmentId: string) {
    const enrollment = await getEnrollment(tx, enrollmentId);
    await lockPlan(tx, planId, ['PUBLISHED']);
    await lockEnrollments(tx, [enrollmentId]);
    return enrollment;
  }

  async download(fileId: string) {
    const file = found(await this.db.submissionFile.findFirst({ where: { id: fileId, submission: { enrollment: enrollmentScope() } }, include: { submission: true } }));
    const content = await this.storage.open(file.storageKey);
    const { planId, enrollmentId } = file.submission;
    await audit(this.db, 'submission.download', stored('Tải tệp {file}', { file: file.originalName }), { planId, entityId: enrollmentId });
    return { content, file };
  }
}
