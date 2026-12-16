// Adds one visible example of every status the screens can filter, without touching existing accounts.
import { readFile } from 'node:fs/promises';
import { finalScore, gradeFor, sideScore } from '../src/common/score.ts';
import type { Prisma, PrismaClient, SupervisorKind } from '../src/generated/prisma/client.ts';

type Tx = Prisma.TransactionClient;
const sample = 'Mẫu trạng thái';

async function userByUsername(db: PrismaClient, username: string) {
  const user = await db.user.findFirst({ where: { username } });
  if (!user) throw new Error(`Thiếu tài khoản ${username}. Hãy nhập dữ liệu demo trước.`);
  return user;
}

async function spareStudent(tx: Tx, planId: string, used: string[]) {
  const row = await tx.studentProfile.findFirst({
    where: {
      studentCode: { startsWith: '64A' },
      userId: used.length ? { notIn: used } : undefined,
      enrollments: { none: { planId } },
    },
    orderBy: { studentCode: 'asc' },
  });
  if (!row) throw new Error('Không còn sinh viên khóa 64 để gắn trạng thái mẫu.');
  used.push(row.userId);
  return row;
}

async function ensurePlans(tx: Tx, yearId: string, yearStart: Date, yearEnd: Date, hostSchoolId: string, managerId: string, leaderId: string, lecturerId: string, mentorId: string, used: string[]) {
  const fits = (start: string, end: string) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (startDate < yearStart || endDate > yearEnd) throw new Error('Ngày của kế hoạch mẫu nằm ngoài năm học đang có.');
    return { startDate, endDate };
  };
  const outlines = [
    {
      code: 'DEMO-KT-NHAP', name: 'Kiến tập mẫu – Dự thảo', status: 'DRAFT' as const,
      ...fits('2027-06-07', '2027-06-25'), submittedById: null, approvedById: null, host: 'PENDING' as const,
      steps: [{ to: 'DRAFT' as const, actorId: managerId, at: '2026-11-02T02:00:00Z', comment: null }],
    },
    {
      code: 'DEMO-KT-DUYET', name: 'Kiến tập mẫu – Đã duyệt', status: 'APPROVED' as const,
      ...fits('2027-05-03', '2027-05-21'), submittedById: managerId, approvedById: leaderId, host: 'CONFIRMED' as const,
      steps: [
        { to: 'DRAFT' as const, actorId: managerId, at: '2026-10-05T02:00:00Z', comment: null },
        { to: 'SUBMITTED' as const, actorId: managerId, at: '2026-10-12T02:00:00Z', comment: null },
        { to: 'APPROVED' as const, actorId: leaderId, at: '2026-10-20T02:00:00Z', comment: null },
      ],
    },
    {
      code: 'DEMO-KT-HUY', name: 'Kiến tập mẫu – Đã hủy', status: 'CANCELLED' as const,
      ...fits('2026-09-07', '2026-09-25'), submittedById: managerId, approvedById: leaderId, host: 'CONFIRMED' as const,
      steps: [
        { to: 'DRAFT' as const, actorId: managerId, at: '2026-08-10T02:00:00Z', comment: null },
        { to: 'SUBMITTED' as const, actorId: managerId, at: '2026-08-17T02:00:00Z', comment: null },
        { to: 'APPROVED' as const, actorId: leaderId, at: '2026-08-24T02:00:00Z', comment: null },
        { to: 'PUBLISHED' as const, actorId: managerId, at: '2026-08-28T02:00:00Z', comment: null },
        { to: 'CANCELLED' as const, actorId: leaderId, at: '2026-09-01T02:00:00Z', comment: 'Trường tiếp nhận đổi lịch, đợt không còn phù hợp.' },
      ],
    },
  ];
  for (const outline of outlines) {
    if (await tx.internshipPlan.findUnique({ where: { code: outline.code } })) continue;
    const plan = await tx.internshipPlan.create({ data: {
      code: outline.code, name: outline.name, academicYearId: yearId, startDate: outline.startDate, endDate: outline.endDate,
      objectives: 'Kế hoạch mẫu để xem trạng thái trên danh sách.', status: outline.status,
      lecturerWeight: 40, mentorWeight: 60, submittedById: outline.submittedById, approvedById: outline.approvedById,
    } });
    await tx.planStatusHistory.createMany({ data: outline.steps.map((step, index) => ({
      planId: plan.id, fromStatus: outline.steps[index - 1]?.to ?? null, toStatus: step.to, actorId: step.actorId,
      comment: step.comment, createdAt: new Date(step.at),
    })) });
    const confirmed = outline.host === 'CONFIRMED';
    await tx.planHostSchool.create({ data: {
      planId: plan.id, hostSchoolId, quota: 10, status: outline.host,
      confirmedById: confirmed ? managerId : null, confirmedAt: confirmed ? new Date(outline.steps.at(-1)!.at) : null,
      note: confirmed ? 'Trường đã xác nhận nhận nhóm mẫu.' : 'Đang chờ trường trả lời.',
    } });
    if (outline.status !== 'APPROVED') continue;
    const delegation = await tx.delegation.create({ data: { planId: plan.id, code: 'ĐK-MẪU', hostSchoolId } });
    const group = await tx.internshipGroup.create({ data: {
      planId: plan.id, delegationId: delegation.id, name: 'Nhóm mẫu', lecturerId, mentorId,
    } });
    const student = await spareStudent(tx, plan.id, used);
    const groupedAt = new Date('2026-10-21T02:00:00Z');
    const enrollment = await tx.enrollment.create({ data: {
      planId: plan.id, studentId: student.userId, groupId: group.id, groupedAt, status: 'CONFIRMED',
    } });
    await tx.groupMembership.create({ data: { enrollmentId: enrollment.id, groupId: group.id, joinedAt: groupedAt } });
  }
}

async function ensureActivity(tx: Tx, groupId: string, title: string, status: 'PLANNED' | 'CANCELLED', startAt: Date, endAt: Date, cancelReason: string | null) {
  const existing = await tx.activity.findFirst({ where: { groupId, title } });
  if (existing) {
    if (existing.status === 'PLANNED' && status === 'PLANNED') await tx.activity.update({ where: { id: existing.id }, data: { startAt, endAt } });
    return;
  }
  await tx.activity.create({ data: {
    groupId, title, description: 'Dữ liệu mẫu để xem trạng thái trên lịch.', location: 'Phòng bộ môn', startAt, endAt, status, cancelReason,
  } });
}

async function ensureAccount(tx: Tx, classroomId: string, input: { username: string; fullName: string; status: 'PENDING' | 'LOCKED'; gender: 'OTHER' | 'MALE'; studentCode: string; grantedById: string }) {
  if (await tx.user.findFirst({ where: { username: input.username } })) return;
  await tx.user.create({ data: {
    username: input.username, fullName: input.fullName, email: `${input.username}@example.test`, status: input.status,
    roles: { create: { role: 'STUDENT', grantedById: input.grantedById } },
    studentProfile: { create: { studentCode: input.studentCode, classId: classroomId, gender: input.gender, dateOfBirth: new Date('2006-04-12') } },
  } });
}

async function scoredForm(tx: Tx, planId: string, enrollmentId: string, evaluatorKind: SupervisorKind, evaluatorId: string, criteria: { id: string; maxScore: Prisma.Decimal }[]) {
  const points = criteria.map((criterion) => Math.round(Number(criterion.maxScore) * 80) / 100);
  const total = sideScore(points, criteria.map((criterion) => Number(criterion.maxScore)));
  const form = await tx.evaluation.create({ data: {
    planId, enrollmentId, evaluatorKind, evaluatorId, status: 'SUBMITTED', totalScore: total, submittedAt: new Date(),
    comment: `${sample}: phiếu đã nộp, điểm đang chờ công bố.`,
  } });
  await tx.evaluationScore.createMany({ data: criteria.map((criterion, index) => ({
    evaluationId: form.id, criterionId: criterion.id, planId, evaluatorKind, score: points[index]!,
  })) });
  return total;
}

export async function fillStatusGallery(db: PrismaClient) {
  const published = await db.internshipPlan.findUnique({ where: { code: 'DEMO-KT-26B' }, include: { academicYear: true } });
  if (!published) throw new Error('Chưa có kế hoạch DEMO-KT-26B.');
  const manager = await userByUsername(db, 'demo.ql');
  const leader = await userByUsername(db, 'demo.ld');
  const group = await db.internshipGroup.findFirst({
    where: { planId: published.id, lecturerId: { not: null }, mentorId: { not: null } }, orderBy: { name: 'asc' },
  });
  if (!group?.lecturerId || !group.mentorId) throw new Error('Đợt đang công bố chưa có nhóm đủ người hướng dẫn.');
  const lecturerId = group.lecturerId;
  const mentorId = group.mentorId;
  const delegation = await db.delegation.findUniqueOrThrow({ where: { id: group.delegationId } });
  const classroom = await db.studentClass.findFirst({ where: { code: { startsWith: '65A' } }, orderBy: { code: 'asc' } });
  if (!classroom) throw new Error('Chưa có lớp khóa 65.');
  const reference: { hostSchools: { code: string; name: string; address: string }[] } =
    JSON.parse(await readFile(new URL('./data/vinh-university.json', import.meta.url), 'utf8'));
  const declinedSchool = reference.hostSchools.find((school) => school.code === 'NA100');
  if (!declinedSchool) throw new Error('Thiếu trường NA100 trong danh mục.');

  const hour = 60 * 60 * 1000;
  const now = Date.now();
  await db.$transaction(async (tx) => {
    const used: string[] = [];
    await ensurePlans(tx, published.academicYearId, published.academicYear.startDate, published.academicYear.endDate, delegation.hostSchoolId, manager.id, leader.id, lecturerId, mentorId, used);
    const school = await tx.hostSchool.upsert({ where: { code: declinedSchool.code }, update: {}, create: declinedSchool });
    const reception = await tx.planHostSchool.findUnique({ where: { planId_hostSchoolId: { planId: published.id, hostSchoolId: school.id } } });
    if (!reception) await tx.planHostSchool.create({ data: {
      planId: published.id, hostSchoolId: school.id, quota: 8, status: 'DECLINED', note: 'Trường không còn chỗ nhận trong học kỳ này.',
    } });

    await ensureActivity(tx, group.id, 'Mẫu · Sắp diễn ra', 'PLANNED', new Date(now + 48 * hour), new Date(now + 50 * hour), null);
    await ensureActivity(tx, group.id, 'Mẫu · Đang diễn ra', 'PLANNED', new Date(now - hour), new Date(now + 30 * hour), null);
    await ensureActivity(tx, group.id, 'Mẫu · Quá hạn cập nhật', 'PLANNED', new Date(now - 72 * hour), new Date(now - 70 * hour), null);
    await ensureActivity(tx, group.id, 'Mẫu · Đã hủy', 'CANCELLED', new Date(now - 10 * hour), new Date(now - 8 * hour), 'Lớp nghỉ đột xuất, hoạt động không tổ chức lại.');

    await ensureAccount(tx, classroom.id, { username: 'demo.cho', fullName: 'Lê Minh An', status: 'PENDING', gender: 'OTHER', studentCode: '65A140209091', grantedById: manager.id });
    await ensureAccount(tx, classroom.id, { username: 'demo.khoa', fullName: 'Phạm Văn Khóa', status: 'LOCKED', gender: 'MALE', studentCode: '65A140209092', grantedById: manager.id });

    if (!(await tx.enrollment.findFirst({ where: { planId: published.id, withdrawalReason: { startsWith: sample } } }))) {
      const student = await spareStudent(tx, published.id, used);
      await tx.enrollment.create({ data: {
        planId: published.id, studentId: student.userId, status: 'WITHDRAWN', withdrawalReason: `${sample}: sinh viên rút vì lý do cá nhân.`,
      } });
    }
    if (!(await tx.enrollment.findFirst({ where: { planId: published.id, status: 'PENDING' } }))) {
      const student = await spareStudent(tx, published.id, used);
      await tx.enrollment.create({ data: { planId: published.id, studentId: student.userId, status: 'PENDING' } });
    }

    if (!(await tx.submission.findFirst({ where: { planId: published.id, status: 'RECALLED', note: { startsWith: sample } } }))) {
      const live = await tx.submission.findFirst({ where: { planId: published.id, status: { in: ['SUBMITTED', 'CONFIRMED'] } }, orderBy: { submittedAt: 'desc' } });
      if (!live) throw new Error('Không có lần nộp để gắn trạng thái đã thu hồi.');
      const max = await tx.submission.aggregate({ where: { enrollmentId: live.enrollmentId, requirementId: live.requirementId }, _max: { attemptNo: true } });
      await tx.submission.create({ data: {
        planId: published.id, enrollmentId: live.enrollmentId, requirementId: live.requirementId,
        attemptNo: (max._max.attemptNo ?? 0) + 1, status: 'RECALLED', note: `${sample}: lần nộp đã thu hồi.`,
      } });
    }

    const draftAuthors = await tx.user.findMany({
      where: { OR: [{ id: { in: [lecturerId, mentorId] } }, { status: 'ACTIVE', roles: { some: { role: { in: ['MANAGER', 'SUPER_ADMIN'] } } } }] },
      select: { id: true, roles: { select: { role: true } } },
    });
    const seen = new Set<string>();
    for (const author of draftAuthors) {
      if (seen.has(author.id)) continue;
      seen.add(author.id);
      if (await tx.feedback.findFirst({ where: { authorId: author.id, content: { startsWith: `${sample}: bản nháp` } } })) continue;
      const enrollment = await tx.enrollment.findFirst({ where: { planId: published.id, groupId: group.id, status: 'CONFIRMED' }, orderBy: { student: { studentCode: 'asc' } } });
      if (!enrollment) throw new Error('Nhóm mẫu chưa có sinh viên đã xác nhận.');
      const kind: SupervisorKind = author.id === mentorId ? 'MENTOR' : 'LECTURER';
      await tx.feedback.create({ data: {
        enrollmentId: enrollment.id, activityId: null, authorId: author.id, authorKind: kind, status: 'DRAFT',
        content: `${sample}: bản nháp, chưa gửi cho sinh viên.`,
      } });
    }

    if (!(await tx.evaluation.findFirst({ where: { planId: published.id, comment: { startsWith: `${sample}: phiếu` } } }))) {
      const candidate = await tx.enrollment.findFirst({
        where: { planId: published.id, status: 'CONFIRMED', groupId: { not: null }, evaluations: { none: {} }, result: { is: null } },
        orderBy: { student: { studentCode: 'asc' } }, include: { group: true },
      });
      if (!candidate?.group?.lecturerId || !candidate.group.mentorId) throw new Error('Không còn sinh viên để gắn điểm đã tổng hợp.');
      const rubric = await tx.evaluationCriterion.findMany({ where: { planId: published.id }, orderBy: { sortOrder: 'asc' } });
      const lecturerCriteria = rubric.filter((criterion) => criterion.evaluatorKind === 'LECTURER');
      const mentorCriteria = rubric.filter((criterion) => criterion.evaluatorKind === 'MENTOR');
      if (!lecturerCriteria.length || !mentorCriteria.length) throw new Error('Đợt đang công bố chưa có tiêu chí chấm.');
      const lecturerScore = await scoredForm(tx, published.id, candidate.id, 'LECTURER', candidate.group.lecturerId, lecturerCriteria);
      const mentorScore = await scoredForm(tx, published.id, candidate.id, 'MENTOR', candidate.group.mentorId, mentorCriteria);
      const total = finalScore(lecturerScore, mentorScore, published.lecturerWeight ?? 40, published.mentorWeight ?? 60);
      const levels = await tx.gradeLevel.findMany({ where: { planId: published.id } });
      const grade = gradeFor(total, levels.map((level) => ({ ...level, minScore: Number(level.minScore) })));
      if (!grade) throw new Error('Không xếp được loại cho điểm mẫu.');
      await tx.enrollmentResult.create({ data: {
        enrollmentId: candidate.id, planId: published.id, lecturerScore, mentorScore, finalScore: total, gradeLevelId: grade.id,
        status: 'AGGREGATED', aggregatedById: manager.id,
      } });
    }

    if (!(await tx.notification.findFirst({ where: { title: 'Mẫu · Thông báo chưa gửi' } }))) {
      await tx.notification.create({ data: {
        title: 'Mẫu · Thông báo chưa gửi', content: 'Nội dung này vẫn là bản nháp. Chưa gửi tới sinh viên.',
        senderId: manager.id, targetRole: 'STUDENT', targetPlanId: published.id, status: 'DRAFT',
      } });
    }
  }, { timeout: 60_000 });
  console.log('Dữ liệu mẫu trạng thái đã được bổ sung. Chạy lại không ghi đè tài khoản hay mật khẩu.');
}
