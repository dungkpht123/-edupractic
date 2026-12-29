import { Injectable } from '@nestjs/common';
import type { EvidenceStatus, HomeworkAttempt, HomeworkRow, HomeworkStudentRow, Items } from '@edupractic/contract';
import { acts, currentUser } from '../../common/context.ts';
import { fail, found, rule, stateChanged } from '../../common/errors.ts';
import { formatDateTime } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { active, nameOrNull, person, personName } from '../../db/rows.ts';
import { enrollmentScope, getActivity, groupScope, lockEnrollments, lockPlan, supervises, supervisorKind } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { EnrollmentStatus, SubmissionStatus } from '../../generated/prisma/enums.ts';
import { MAX_FILES } from '../evidence/evidence.service.ts';
import { checkFile } from '../evidence/file-type.ts';
import { StorageService } from '../evidence/storage.service.ts';
import type { HandInDto, HomeworkDto } from './homework.dto.ts';

const attemptInclude = { reviewedBy: person, files: { orderBy: { id: 'asc' } } } satisfies Prisma.HomeworkSubmissionInclude;
type Attempt = Prisma.HomeworkSubmissionGetPayload<{ include: typeof attemptInclude }>;
const attemptRow = (s: Attempt, dueAt: Date): HomeworkAttempt => ({
  id: s.id, attemptNo: s.attemptNo, status: s.status, note: s.note, linkUrl: s.linkUrl, submittedAt: s.submittedAt.toISOString(), isLate: s.submittedAt > dueAt,
  reviewedBy: nameOrNull(s.reviewedBy), reviewedAt: s.reviewedAt?.toISOString() ?? null, reviewComment: s.reviewComment,
  files: s.files.map(({ id, originalName, sizeBytes, mimeType }) => ({ id, originalName, sizeBytes, mimeType })),
});
/** The newest attempt that the student did not recall. Attempts are sorted from new to old. */
const currentOf = <T extends { status: SubmissionStatus }>(attempts: T[]) => attempts.find((s) => s.status !== 'RECALLED');
const statusOf = (current: { status: SubmissionStatus } | undefined) => (current?.status ?? 'NOT_SUBMITTED') as EvidenceStatus;
/** Handed in and not sent back. This work stays with the group that got the homework, also after the student moves to another one (BR-37). */
const live = { status: { in: ['SUBMITTED', 'CONFIRMED'] } } satisfies Prisma.HomeworkSubmissionWhereInput;
const activityWithPlan = { include: { group: { include: { plan: true } } } } satisfies Prisma.ActivityDefaultArgs;

/** Work that a supervisor gives to the group after a session, BR-35 to BR-42 in docs/13-bai-tap-sau-buoi.md. */
@Injectable()
export class HomeworkService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async list(activityId: string): Promise<Items<HomeworkRow>> {
    const { group, status: activityStatus } = await getActivity(this.db, activityId);
    const isOpen = group.plan.status === 'PUBLISHED';
    const members = await this.db.enrollment.findMany({ where: { groupId: group.id, ...active }, select: { id: true, studentId: true, status: true } });
    const memberIds = new Set(members.map((e) => e.id));
    const me = acts('STUDENT') ? members.find((e) => e.studentId === currentUser().id) : undefined;
    const records = await this.db.homework.findMany({
      where: { activityId }, orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
      include: { createdBy: person, submissions: { where: { enrollment: active }, orderBy: { attemptNo: 'desc' }, include: attemptInclude }, _count: { select: { submissions: true } } },
    });
    return {
      data: records.map((h) => {
        const handedIn = h.submissions.filter((s) => s.status === 'SUBMITTED' || s.status === 'CONFIRMED');
        const own = me ? h.submissions.filter((s) => s.enrollmentId === me.id) : [];
        return {
          id: h.id, title: h.title, instructions: h.instructions, linkUrl: h.linkUrl, dueAt: h.dueAt.toISOString(),
          file: h.originalName && h.sizeBytes ? { originalName: h.originalName, sizeBytes: h.sizeBytes } : null,
          givenBy: h.givenBy, author: personName(h.createdBy), handedIn: handedIn.length, waiting: handedIn.filter((s) => s.status === 'SUBMITTED').length,
          students: members.length + handedIn.filter((s) => !memberIds.has(s.enrollmentId)).length,
          canManage: isOpen && acts('LECTURER', 'MENTOR') && supervises(group, h.givenBy), hasSubmissions: h._count.submissions > 0,
          mine: me ? { status: statusOf(currentOf(own)), blockedReason: this.block(isOpen, activityStatus === 'CANCELLED', me.status, currentOf(own)?.status), attempts: own.map((s) => attemptRow(s, h.dueAt)) } : null,
        };
      }),
    };
  }

  /** Why a student cannot hand this in. Null when they can. */
  private block(isOpen: boolean, isCancelled: boolean, enrollment: EnrollmentStatus, current: SubmissionStatus | undefined): string | null {
    if (!isOpen) return t('Đợt đã kết thúc');
    if (enrollment !== 'CONFIRMED') return t('Đợt của bạn đã kết thúc');
    if (current === 'SUBMITTED') return t('Đang chờ duyệt');
    if (current === 'CONFIRMED') return t('Bài đã đạt');
    if (isCancelled) return t('Hoạt động đã bị hủy.');
    return null;
  }

  give(activityId: string, dto: HomeworkDto, upload: Express.Multer.File | undefined) {
    return this.withFiles(upload ? [upload] : [], async (tx, [file]) => {
      const { group } = await getActivity(tx, activityId);
      await lockPlan(tx, group.planId, ['PUBLISHED']);
      await tx.$queryRaw`SELECT id FROM activities WHERE id = ${activityId}::uuid FOR SHARE`;
      const activity = await getActivity(tx, activityId);
      if (activity.status === 'CANCELLED') rule(t('Hoạt động đã bị hủy.'));
      this.checkDue(dto.dueAt, activity.startAt);
      const { id } = await tx.homework.create({ data: { ...dto, ...file, activityId, givenBy: supervisorKind(), createdById: currentUser().id } });
      await audit(tx, 'homework.create', stored('Giao bài tập {title} cho {group}', { title: dto.title, group: group.name }), { planId: group.planId, entityId: id });
      await notify(tx, [...await this.members(tx, group.id), group.lecturerId, group.mentorId].filter((one) => one !== currentUser().id), stored('Bài tập mới: {title}', { title: dto.title }),
        stored('{name} giao bài sau buổi {activity}. Hạn nộp: {dueAt}.', { name: currentUser().fullName, activity: activity.title, dueAt: formatDateTime(dto.dueAt) }), this.link(activityId));
      return { id };
    });
  }

  async update(id: string, dto: HomeworkDto, upload: Express.Multer.File | undefined) {
    const replaced = await this.withFiles(upload ? [upload] : [], async (tx, [file]) => {
      const homework = await this.lockOwn(tx, id);
      const { group, startAt } = homework.activity;
      const isMoved = dto.dueAt.getTime() !== homework.dueAt.getTime();
      if (isMoved) this.checkDue(dto.dueAt, startAt);
      await tx.homework.update({ where: { id }, data: { ...dto, ...file } });
      await audit(tx, 'homework.update', stored('Sửa bài tập {title} của {group}', { title: dto.title, group: group.name }), {
        planId: group.planId, entityId: id, before: { title: homework.title, dueAt: homework.dueAt }, after: { title: dto.title, dueAt: dto.dueAt },
      });
      if (isMoved) {
        await notify(tx, await this.members(tx, group.id), stored('Đổi hạn nộp: {title}', { title: dto.title }),
          stored('Hạn nộp mới: {dueAt}.', { dueAt: formatDateTime(dto.dueAt) }), this.link(homework.activityId));
      }
      return file ? homework.storageKey : null;
    });
    if (replaced) await this.storage.remove([replaced]);
  }

  /** BR-41. */
  async remove(id: string) {
    const key = await this.db.write(async (tx) => {
      const { title, storageKey, activity: { group } } = await this.lockOwn(tx, id);
      if (await tx.homeworkSubmission.count({ where: { homeworkId: id } })) rule(t('Đã có sinh viên nộp bài nên không xóa được bài tập này.'));
      await tx.homework.delete({ where: { id } });
      await audit(tx, 'homework.delete', stored('Xóa bài tập {title} của {group}', { title, group: group.name }), { planId: group.planId, entityId: id });
      return storageKey;
    });
    if (key) await this.storage.remove([key]);
  }

  /** Everyone in the group and whoever left it after handing in, those who wait for review first. */
  async submissions(id: string): Promise<Items<HomeworkStudentRow>> {
    const { dueAt, givenBy, activity: { group } } = await this.read(this.db, id);
    const canReview = group.plan.status === 'PUBLISHED' && acts('LECTURER', 'MENTOR') && supervises(group, givenBy);
    const members = await this.db.enrollment.findMany({
      where: { ...active, OR: [{ groupId: group.id }, { homework: { some: { homeworkId: id, ...live } } }] }, orderBy: { student: { studentCode: 'asc' } },
      include: { student: { include: { user: { select: { fullName: true } } } }, homework: { where: { homeworkId: id }, orderBy: { attemptNo: 'desc' }, include: attemptInclude } },
    });
    const rows = members.map<HomeworkStudentRow>((e) => {
      const status = statusOf(currentOf(e.homework));
      return {
        enrollmentId: e.id, studentCode: e.student.studentCode, fullName: e.student.user.fullName, status, canReview: canReview && status === 'SUBMITTED', hasLeft: e.groupId !== group.id,
        attempts: e.homework.map((s) => attemptRow(s, dueAt)),
      };
    });
    return { data: [...rows.filter((row) => row.status === 'SUBMITTED'), ...rows.filter((row) => row.status !== 'SUBMITTED')] };
  }

  async handIn(id: string, { note, linkUrl }: HandInDto, uploads: Express.Multer.File[]) {
    if (!linkUrl && uploads.length === 0) rule(t('Vui lòng dán link hoặc chọn ít nhất một tệp.'));
    if (uploads.length > MAX_FILES) rule(t('Mỗi lần nộp tối đa 5 tệp.'));
    await this.withFiles(uploads, async (tx, files) => {
      const { title, dueAt, givenBy, activityId, activity: { status: activityStatus, group } } = await this.read(tx, id);
      const plan = await lockPlan(tx, group.planId, ['PUBLISHED']);
      const mine = { studentId: currentUser().id, groupId: group.id };
      await lockEnrollments(tx, [found(await tx.enrollment.findFirst({ where: mine })).id]);
      const enrollment = found(await tx.enrollment.findFirst({ where: mine }));
      const attempts = await tx.homeworkSubmission.findMany({ where: { homeworkId: id, enrollmentId: enrollment.id }, orderBy: { attemptNo: 'desc' } });
      const current = currentOf(attempts);
      if (current && current.status !== 'NEEDS_REVISION') stateChanged();
      const blocked = this.block(true, activityStatus === 'CANCELLED', enrollment.status, current?.status);
      if (blocked) rule(blocked);
      const created = await tx.homeworkSubmission.create({
        data: { homeworkId: id, enrollmentId: enrollment.id, attemptNo: (attempts[0]?.attemptNo ?? 0) + 1, note, linkUrl, files: { createMany: { data: files } } },
      });
      const who = { name: currentUser().fullName, title };
      await audit(tx, 'homework.hand-in', stored('{name} nộp {title}', who), { planId: plan.id, entityId: created.id });
      await notify(tx, [givenBy === 'LECTURER' ? group.lecturerId : group.mentorId], stored('Có bài tập chờ duyệt'),
        created.submittedAt > dueAt ? stored('{name} nộp {title} trễ hạn. Hạn nộp là {dueAt}.', { ...who, dueAt: formatDateTime(dueAt) }) : stored('{name} đã nộp {title}.', who), this.link(activityId));
    });
  }

  recall(id: string) {
    return this.db.write(async (tx) => {
      const { homework, enrollmentId } = found(await tx.homeworkSubmission.findFirst({ where: { id, enrollment: enrollmentScope() }, include: { homework: { include: { activity: activityWithPlan } } } }));
      const { planId } = homework.activity.group;
      await lockPlan(tx, planId, ['PUBLISHED']);
      await lockEnrollments(tx, [enrollmentId]);
      const { count } = await tx.homeworkSubmission.updateMany({ where: { id, status: 'SUBMITTED' }, data: { status: 'RECALLED' } });
      if (count === 0) stateChanged();
      await audit(tx, 'homework.recall', stored('{name} thu hồi một lần nộp', { name: currentUser().fullName }), { planId, entityId: id });
    });
  }

  pass(id: string, comment: string | null) {
    return this.review(id, 'CONFIRMED', comment);
  }
  requestRevision(id: string, why: string) {
    return this.review(id, 'NEEDS_REVISION', why);
  }

  private review(id: string, status: 'CONFIRMED' | 'NEEDS_REVISION', comment: string | null) {
    return this.db.write(async (tx) => {
      const { homework, enrollment } = found(await tx.homeworkSubmission.findFirst({
        where: { id, homework: { activity: { group: groupScope() } } },
        include: { homework: { include: { activity: activityWithPlan } }, enrollment: { include: { student: { include: { user: { select: { fullName: true } } } } } } },
      }));
      const { title, givenBy, activityId, activity: { group } } = homework;
      await lockPlan(tx, group.planId, ['PUBLISHED']);
      await lockEnrollments(tx, [enrollment.id]);
      this.needOwn(group, givenBy);
      // Read under the lock. Whoever left the group cannot open this homework any more, so there is no page to link to and no second attempt.
      const { groupId } = await tx.enrollment.findUniqueOrThrow({ where: { id: enrollment.id }, select: { groupId: true } });
      const hasLeft = groupId !== group.id;
      if (hasLeft && status === 'NEEDS_REVISION') rule(t('Sinh viên đã chuyển nhóm nên không nộp lại được bài này. Bạn vẫn ghi nhận bài đạt được.'));
      const { count } = await tx.homeworkSubmission.updateMany({
        where: { id, status: 'SUBMITTED' }, data: { status, reviewComment: comment, reviewedById: currentUser().id, reviewedAt: new Date() },
      });
      if (count === 0) stateChanged();
      const who = { title, name: enrollment.student.user.fullName };
      if (status === 'CONFIRMED') {
        await audit(tx, 'homework.confirm', stored('Xác nhận {title} của {name}', who), { planId: group.planId, entityId: id });
        await notify(tx, [enrollment.studentId], stored('Bài tập đã đạt: {title}', { title }), stored('{title} của bạn đã được xác nhận.', { title }), hasLeft ? undefined : this.link(activityId));
      } else {
        await audit(tx, 'homework.request-revision', stored('Yêu cầu sửa {title} của {name}', who), { planId: group.planId, entityId: id, reason: comment });
        await notify(tx, [enrollment.studentId], stored('Bài tập cần sửa: {title}', { title }), stored('{title}: {why}', { title, why: comment! }), this.link(activityId));
      }
    });
  }

  async template(id: string) {
    const { storageKey, originalName, mimeType, sizeBytes } = await this.read(this.db, id);
    if (!storageKey || !originalName || !mimeType || !sizeBytes) return fail(404, 'NOT_FOUND', t('Bài tập này không có tệp mẫu.'));
    return { content: await this.storage.open(storageKey), file: { originalName, mimeType, sizeBytes } };
  }

  async download(fileId: string) {
    const file = found(await this.db.homeworkFile.findFirst({
      where: { id: fileId, submission: { homework: { activity: { group: groupScope() } }, ...(acts('STUDENT') ? { enrollment: enrollmentScope() } : {}) } },
      include: { submission: { select: { enrollmentId: true, enrollment: { select: { planId: true } } } } },
    }));
    const content = await this.storage.open(file.storageKey);
    await audit(this.db, 'homework.download', stored('Tải tệp {file}', { file: file.originalName }), { planId: file.submission.enrollment.planId, entityId: file.submission.enrollmentId });
    return { content, file };
  }

  /** BR-36. */
  private checkDue(dueAt: Date, startAt: Date) {
    if (dueAt <= new Date() || dueAt <= startAt) rule(t('Hạn nộp phải sau thời điểm hiện tại và sau giờ bắt đầu buổi.'));
  }
  /** BR-38. */
  private needOwn(group: Parameters<typeof supervises>[0], givenBy: Parameters<typeof supervises>[1]) {
    if (!supervises(group, givenBy)) fail(403, 'FORBIDDEN', t('Bài tập này do phía khác giao.'));
  }
  private read = async (db: Db, id: string) => found(await db.homework.findFirst({ where: { id, activity: { group: groupScope() } }, include: { activity: activityWithPlan } }));
  private async lockOwn(tx: Db, id: string) {
    const { activity, givenBy } = await this.read(tx, id);
    await lockPlan(tx, activity.group.planId, ['PUBLISHED']);
    this.needOwn(activity.group, givenBy);
    // The activity too, so its start cannot move past a due date that is being changed.
    await tx.$queryRaw`SELECT id FROM activities WHERE id = ${activity.id}::uuid FOR SHARE`;
    await tx.$queryRaw`SELECT id FROM homework WHERE id = ${id}::uuid FOR UPDATE`;
    return this.read(tx, id);
  }
  private members = async (db: Db, groupId: string) => (await db.enrollment.findMany({ where: { groupId, status: 'CONFIRMED' }, select: { studentId: true } })).map((e) => e.studentId);
  /** Opens the homework of this activity. */
  private link = (activityId: string) => ({ page: 'schedule', query: { activity: activityId, open: 'homework' } });

  /** Runs one write with files that are already checked. When it fails its rows are gone, so the files go too. */
  private async withFiles<T>(uploads: Express.Multer.File[], step: (tx: Db, files: { storageKey: string; originalName: string; mimeType: string; sizeBytes: number }[]) => Promise<T>): Promise<T> {
    const checked = uploads.map(checkFile);
    const files: { storageKey: string; originalName: string; mimeType: string; sizeBytes: number }[] = [];
    try {
      for (const { content, originalName, mimeType } of checked) files.push({ storageKey: await this.storage.save(content), originalName, mimeType, sizeBytes: content.length });
      return await this.db.write((tx) => step(tx, files));
    } catch (error) {
      await this.storage.remove(files.map((file) => file.storageKey));
      throw error;
    }
  }
}
