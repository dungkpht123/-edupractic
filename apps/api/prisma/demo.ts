// Explicit local demo import. The normal migration and startup scripts never create these records.
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { finalScore, gradeFor, sideScore } from '../src/common/score.ts';
import { loadEnv } from '../src/env.ts';
import { PrismaClient, type Prisma, type Role, type PlanStatus } from '../src/generated/prisma/client.ts';
import { at, comments, departments, plans, requirements, schedule, student } from './demo-data.ts';
import { fillStatusGallery } from './demo-gallery.ts';
import { saveReport } from './demo-evidence.ts';

type Tx = Prisma.TransactionClient;
type Plan = typeof plans[number];
const accountFile = 'demo-accounts.local';
const createdFiles: string[] = [];
const accounts: { role: Role; id: string; username: string; fullName: string; password: string }[] = [];

function person(role: Role, username: string, fullName: string) {
  const id = randomUUID();
  accounts.push({ id, role, username: username.toLowerCase(), fullName, password: randomBytes(15).toString('base64url') });
  return id;
}

const manager = person('MANAGER', 'demo.ql', 'Nguyễn Thị Bích Ngọc');
const leader = person('LEADER', 'demo.ld', 'Trần Văn Khánh');
const teams = departments.map((dept, d) => {
  const lecturerCode = `GVKT0${d + 1}`;
  const lecturerId = person('LECTURER', lecturerCode, dept.lecturer);
  const mentorId = person('MENTOR', `demo.hd0${d + 1}`, dept.mentor);
  const classes = [64, 65].map((cohort) => {
    const id = randomUUID();
    const students = Array.from({ length: 10 }, (_, index) => {
      const data = student(cohort, d, index);
      const userId = person('STUDENT', data.code, data.fullName);
      return { ...data, userId, index, department: d, enrollmentId: randomUUID() };
    });
    return { id, cohort, code: `${cohort}A-${dept.code}`, students };
  });
  return { ...dept, lecturerCode, lecturerId, mentorId, classes };
});

async function createPeople(tx: Tx, users: Prisma.UserCreateManyInput[]) {
  const reference: { majors: { code: string; name: string }[]; hostSchools: { code: string; name: string; address: string }[] } =
    JSON.parse(await readFile(new URL('./data/vinh-university.json', import.meta.url), 'utf8'));
  const codes = teams.map(t => t.major);
  const schools = teams.map(t => t.school);
  await tx.major.createMany({ data: reference.majors.filter(m => codes.includes(m.code)), skipDuplicates: true });
  await tx.hostSchool.createMany({ data: reference.hostSchools.filter(s => schools.includes(s.code)), skipDuplicates: true });
  const majors = await tx.major.findMany({ where: { code: { in: codes }, isActive: true } });
  const sites = await tx.hostSchool.findMany({ where: { code: { in: schools }, isActive: true } });
  if (majors.length !== codes.length || sites.length !== schools.length) throw new Error('Thiếu ngành hoặc trường đang hoạt động trong danh mục.');
  await tx.user.createMany({ data: users });
  await tx.userRole.createMany({ data: accounts.map(({ id, role }) => ({ userId: id, role, grantedAt: new Date('2026-01-16') })) });
  await tx.lecturerProfile.createMany({ data: teams.map((t, i) => ({
    userId: t.lecturerId, lecturerCode: t.lecturerCode, academicTitle: i % 2 ? 'ThS.' : 'TS.',
  })) });
  await tx.mentorProfile.createMany({ data: teams.map((t, i) => ({
    userId: t.mentorId, hostSchoolId: sites.find(s => s.code === t.school)!.id,
    position: `${i % 3 ? 'Giáo viên' : 'Tổ trưởng chuyên môn'} ${t.subject}`,
  })) });
  await tx.studentClass.createMany({ data: teams.flatMap(t => t.classes.map(c => {
    const major = majors.find(m => m.code === t.major)!;
    return { id: c.id, code: c.code, name: `${c.cohort}A – ${major.name}`, majorId: major.id };
  })) });
  await tx.studentProfile.createMany({ data: teams.flatMap(t => t.classes.flatMap(c =>
    c.students.map(({ userId, code, dateOfBirth, gender }) => ({ userId, studentCode: code, dateOfBirth, gender, classId: c.id })))) });
  return sites;
}

const scales = [
  { label: 'Xuất sắc', minScore: 9, isPassing: true }, { label: 'Giỏi', minScore: 8, isPassing: true },
  { label: 'Khá', minScore: 7, isPassing: true }, { label: 'Trung bình', minScore: 5, isPassing: true },
  { label: 'Chưa đạt', minScore: 0, isPassing: false },
];
const criteria = {
  LECTURER: ['Chất lượng phiếu dự giờ', 'Phân tích tình huống sư phạm', 'Báo cáo thu hoạch'],
  MENTOR: ['Tác phong và kỷ luật', 'Giao tiếp với học sinh', 'Tham gia hoạt động của trường'],
};
const kinds = ['LECTURER', 'MENTOR'] as const;

async function createPlan(tx: Tx, p: Plan, sites: Awaited<ReturnType<typeof createPeople>>) {
  const name = `${p.year}-${p.year + 1}`;
  const year = await tx.academicYear.upsert({
    where: { name }, update: {},
    create: { name, startDate: new Date(`${p.year}-08-01`), endDate: new Date(`${p.year + 1}-07-31`) },
  });
  const startDate = new Date(p.start);
  const endDate = at(p.start, 18, 7);
  if (startDate < year.startDate || endDate > year.endDate) throw new Error(`Đợt kiến tập nằm ngoài năm học ${name}.`);
  const planId = randomUUID();
  const closed = p.status === 'CLOSED';
  const waiting = p.status === 'SUBMITTED';
  const day = (n: number, hour = 9) => at(p.start, n, hour);
  const createdAt = waiting ? new Date('2026-12-10T08:00:00+07:00') : day(-28);
  const submitted = waiting ? new Date('2026-12-15T14:00:00+07:00') : day(-25);
  await tx.internshipPlan.create({ data: {
    id: planId, code: p.code, name: p.name, academicYearId: year.id, startDate, endDate,
    objectives: 'Rèn luyện kỹ năng quan sát giờ dạy, quản lý lớp và giao tiếp sư phạm tại trường THPT.',
    content: 'Tuần 1 nhận lớp và dự giờ. Tuần 2 hỗ trợ hoạt động trải nghiệm. Tuần 3 sinh hoạt tổ chuyên môn và nộp báo cáo.',
    status: p.status, lecturerWeight: 40, mentorWeight: 60, submittedById: manager, approvedById: waiting ? null : leader,
    createdAt, updatedAt: closed ? day(21) : waiting ? submitted : day(-7),
  } });
  const history: [PlanStatus, string, Date][] = [['DRAFT', manager, createdAt], ['SUBMITTED', manager, submitted]];
  if (!waiting) history.push(['APPROVED', leader, day(-21)], ['PUBLISHED', manager, day(-7)]);
  if (closed) history.push(['CLOSED', manager, day(21)]);
  await tx.planStatusHistory.createMany({ data: history.map(([toStatus, actorId, date], i) => ({
    planId, fromStatus: history[i - 1]?.[0] ?? null, toStatus, actorId, createdAt: date,
  })) });
  await tx.planHostSchool.createMany({ data: sites.map(site => ({
    planId, hostSchoolId: site.id, quota: 12, status: waiting ? 'PENDING' : 'CONFIRMED',
    confirmedById: waiting ? null : manager, confirmedAt: waiting ? null : day(-18),
    note: waiting ? 'Đề xuất tiếp nhận một nhóm sinh viên.' : 'Tập trung tại phòng hội đồng. Sinh viên mang thẻ và sổ dự giờ.',
  })) });
  const levels = scales.map(scale => ({ ...scale, id: randomUUID(), planId }));
  const rubric = kinds.flatMap(evaluatorKind => criteria[evaluatorKind].map((name, sortOrder) => ({
    id: randomUUID(), planId, evaluatorKind, name, maxScore: [3, 3, 4][sortOrder]!, sortOrder,
  })));
  const items = requirements.map(({ day: due, ...r }) => ({ ...r, id: randomUUID(), planId, dueAt: at(p.start, due, 22) }));
  await tx.gradeLevel.createMany({ data: levels });
  await tx.evaluationCriterion.createMany({ data: rubric });
  await tx.evidenceRequirement.createMany({ data: items });
  await tx.auditLog.create({ data: {
    action: 'demo.import', label: 'Nạp dữ liệu mô phỏng cho đợt {code}', params: { code: p.code }, planId, entityId: planId, entityType: 'plan',
  } });
  const notice = await tx.notification.create({ data: {
    title: waiting ? 'Kế hoạch chờ phê duyệt' : closed ? 'Đã công bố kết quả kiến tập' : 'Lịch hoạt động trải nghiệm tuần thứ hai',
    content: waiting ? `Vui lòng xem xét kế hoạch ${p.name}.` : closed ? 'Sinh viên xem điểm từng phần và xếp loại trong mục Kết quả.' :
      'Thứ Năm, ngày 17/12, các nhóm có mặt tại phòng đa năng lúc 8 giờ. Chuẩn bị phiếu giao nhiệm vụ và tài liệu cho nhóm mình.',
    senderId: manager, status: 'SENT', targetRole: waiting ? 'LEADER' : 'STUDENT', targetPlanId: planId,
    createdAt: waiting ? submitted : closed ? day(18, 17) : day(8, 16), sentAt: waiting ? submitted : closed ? day(18, 17) : day(8, 16),
  } });
  const recipients = waiting ? [leader] : teams.flatMap(t => t.classes.find(c => c.cohort === p.cohort)!.students.map(s => s.userId));
  await tx.notificationRecipient.createMany({ data: recipients.map((userId, i) => ({
    userId, notificationId: notice.id, readAt: i % 3 ? new Date(notice.sentAt!.getTime() + i * 60_000) : null,
  })) });
  return { planId, items, levels, rubric, closed, day };
}

async function populate(tx: Tx, p: Plan, sites: Awaited<ReturnType<typeof createPeople>>, storage: string) {
  const { planId, levels, rubric, items, closed, day } = await createPlan(tx, p, sites);
  if (!p.cohort) return;
  const enrollments: Prisma.EnrollmentCreateManyInput[] = [];
  const memberships: Prisma.GroupMembershipCreateManyInput[] = [];
  const activities: Prisma.ActivityCreateManyInput[] = [];
  const attendance: Prisma.AttendanceCreateManyInput[] = [];
  const feedbacks: Prisma.FeedbackCreateManyInput[] = [];
  const submissions: Prisma.SubmissionCreateManyInput[] = [];
  const files: Prisma.SubmissionFileCreateManyInput[] = [];
  const evaluations: Prisma.EvaluationCreateManyInput[] = [];
  const scores: Prisma.EvaluationScoreCreateManyInput[] = [];
  const results: Prisma.EnrollmentResultCreateManyInput[] = [];

  for (const [d, team] of teams.entries()) {
    const school = sites.find(site => site.code === team.school)!;
    const { lecturerId, mentorId } = team;
    const delegation = await tx.delegation.create({ data: { planId, code: `ĐKT-0${d + 1}`, hostSchoolId: school.id } });
    const { id: groupId } = await tx.internshipGroup.create({ data: {
      planId, delegationId: delegation.id, name: `Nhóm 0${d + 1} – ${team.subject}`, lecturerId, mentorId,
    } });
    const lessons = schedule.map((slot, i) => {
      const done = closed || i < 4;
      const id = randomUUID();
      const startAt = day(slot.day, slot.hour);
      const endAt = at(p.start, slot.day, slot.hour + 1, 30);
      activities.push({
        id, groupId, title: i === 1 ? `Dự giờ: ${team.lesson}` : slot.title, description: slot.task, location: slot.room,
        startAt, endAt, status: done ? 'COMPLETED' : 'PLANNED', createdAt: day(-6), updatedAt: done ? endAt : day(-6),
      });
      return { id, done, endAt };
    });
    for (const s of team.classes.find(c => c.cohort === p.cohort)!.students) {
      const { enrollmentId, index } = s;
      const n = d * 10 + index;
      const groupedAt = day(-12);
      const enrollment: Prisma.EnrollmentCreateManyInput = {
        id: enrollmentId, planId, studentId: s.userId, groupId, groupedAt, status: 'CONFIRMED',
        createdAt: day(-14), updatedAt: closed ? day(18, 16) : groupedAt,
      };
      enrollments.push(enrollment);
      memberships.push({ enrollmentId, groupId, joinedAt: groupedAt });
      for (const [j, lesson] of lessons.entries()) {
        if (!lesson.done) continue;
        const excused = j === 2 && n % 11 === 4;
        const absent = j === 3 && n % 19 === 2;
        attendance.push({
          activityId: lesson.id, enrollmentId, status: excused ? 'EXCUSED' : absent ? 'ABSENT' : 'PRESENT',
          note: excused ? 'Có đơn xin phép, đã nhận nội dung sinh hoạt.' : absent ? 'Vắng, chưa báo với giáo viên hướng dẫn.' : null,
          recordedById: mentorId, recordedAt: lesson.endAt,
        });
      }
      const sentAt = day(3, 16);
      feedbacks.push({
        enrollmentId, activityId: lessons[1]!.id, authorId: mentorId, authorKind: 'MENTOR', status: 'SENT',
        content: comments[(n + (closed ? 2 : 0)) % comments.length]!, createdAt: sentAt, updatedAt: sentAt, sentAt,
      });

      for (const [item, requirement] of items.entries()) {
        // Some students are still preparing their observations. Two early reports per group await the lecturer.
        if (!closed && (item === 0 ? index === 9 : index > 1)) continue;
        const id = randomUUID();
        const submittedAt = item === 0 ? day(4 + (index % 3), 16) : day(closed ? 17 : 8, 17);
        const status = closed ? 'CONFIRMED' : item === 1 || index >= 7 ? 'SUBMITTED' : index === 6 ? 'NEEDS_REVISION' : 'CONFIRMED';
        const reviewedAt = status === 'SUBMITTED' ? null : day(item === 0 ? 7 : 18, 11);
        submissions.push({
          id, planId, enrollmentId, requirementId: requirement.id, attemptNo: 1, submittedAt, status, reviewedAt,
          reviewedById: reviewedAt ? (item === 0 ? mentorId : lecturerId) : null,
          note: item === 0 ? `Em gửi phiếu dự giờ bài “${team.lesson}” tại lớp 10A1.` : closed ? 'Em nộp báo cáo sau ba tuần kiến tập.' : 'Em gửi bản dự thảo để xin góp ý.',
          reviewComment: status === 'NEEDS_REVISION' ? 'Bổ sung thời lượng từng hoạt động và ví dụ về câu trả lời của học sinh.' :
            reviewedAt ? (item === 0 ? 'Phiếu thể hiện đầy đủ tiến trình tiết học.' : 'Đã liên hệ tình huống thực tế với kế hoạch rèn luyện.') : null,
        });
        const file = await saveReport(storage, createdFiles, {
          school: school.name, fullName: s.fullName, studentCode: s.code, department: d, item, index, date: submittedAt,
        });
        files.push({ ...file, submissionId: id });
      }

      if (!closed && index > 1) continue;
      const totals = { LECTURER: 0, MENTOR: 0 };
      for (const [side, evaluatorKind] of kinds.entries()) {
        const formId = randomUUID();
        const criteria = rubric.filter(c => c.evaluatorKind === evaluatorKind);
        const base = n % 29 === 2 ? 4.2 : 6.1 + ((n * 13 + 23) % 36) / 10;
        const values = criteria.map((criterion, j) => {
          const value = (base + ((n + side * 3 + j * 4) % 9 - 4) / 5) * criterion.maxScore / 10;
          return Math.min(criterion.maxScore, Math.round(value * 10) / 10);
        });
        const date = day(closed ? 18 : 8, closed ? 14 + side : 18 + side);
        totals[evaluatorKind] = sideScore(values, criteria.map(c => c.maxScore));
        evaluations.push({
          id: formId, planId, enrollmentId, evaluatorKind, evaluatorId: side === 0 ? lecturerId : mentorId,
          status: closed ? 'SUBMITTED' : 'DRAFT', submittedAt: closed ? date : null, totalScore: closed ? totals[evaluatorKind] : null,
          comment: totals[evaluatorKind] < 5 ? 'Cần rèn thêm kỹ năng tổ chức hoạt động và phân tích tình huống.' :
            side === 0 ? 'Biết liên hệ kiến thức đã học với tình huống trên lớp.' : 'Phối hợp tốt với giáo viên, chủ động hỗ trợ học sinh.',
          createdAt: date, updatedAt: date,
        });
        criteria.forEach((c, j) => {
          if (closed || j < 2) scores.push({ evaluationId: formId, criterionId: c.id, planId, evaluatorKind, score: values[j]! });
        });
      }
      if (closed) {
        const score = finalScore(totals.LECTURER, totals.MENTOR, 40, 60);
        const grade = gradeFor(score, levels)!;
        enrollment.status = grade.isPassing ? 'COMPLETED' : 'NOT_COMPLETED';
        results.push({
          planId, enrollmentId, lecturerScore: totals.LECTURER, mentorScore: totals.MENTOR, finalScore: score, gradeLevelId: grade.id,
          status: 'PUBLISHED', aggregatedById: manager, aggregatedAt: day(18, 16), publishedAt: at(p.start, 18, 16, 30),
        });
      }
    }
  }
  await tx.enrollment.createMany({ data: enrollments });
  await tx.groupMembership.createMany({ data: memberships });
  await tx.activity.createMany({ data: activities });
  await tx.attendance.createMany({ data: attendance });
  await tx.feedback.createMany({ data: feedbacks });
  await tx.submission.createMany({ data: submissions });
  await tx.submissionFile.createMany({ data: files });
  await tx.evaluation.createMany({ data: evaluations });
  await tx.evaluationScore.createMany({ data: scores });
  if (results.length) await tx.enrollmentResult.createMany({ data: results });
}

/** Semester and cohort came after the first demo import. Only empty fields are filled, so a second run completes older data. */
async function fillTerms(db: PrismaClient) {
  for (const { code, semester } of plans) await db.internshipPlan.updateMany({ where: { code, semester: null }, data: { semester } });
  for (const { code, cohort } of teams.flatMap(t => t.classes)) await db.studentClass.updateMany({ where: { code, cohort: null }, data: { cohort: `K${cohort}` } });
}

async function main(db: PrismaClient) {
  const existing = await db.internshipPlan.count({ where: { code: { in: plans.map(p => p.code) } } });
  if (existing === plans.length) {
    console.log('Đã có đủ ba mã kế hoạch demo. Giữ nguyên dữ liệu và mật khẩu hiện có.');
    await fillTerms(db);
    await fillStatusGallery(db);
    return;
  }
  if (existing) throw new Error('Trùng mã kế hoạch demo. Dừng để giữ nguyên dữ liệu hiện có.');
  const storage = resolve(process.env.STORAGE_DIR ?? './storage');
  if (storage !== resolve('storage')) throw new Error('Dữ liệu demo chỉ ghi vào apps/api/storage.');
  const users: Prisma.UserCreateManyInput[] = [];
  for (const { id, username, fullName, password } of accounts) {
    users.push({
      id, username, fullName, email: `${username}@example.test`, status: 'ACTIVE', passwordHash: await hash(password),
      mustChangePassword: false, createdAt: new Date('2026-01-16'), updatedAt: new Date('2026-01-16'),
    });
  }
  // Exclusive writes preserve any existing credentials and uploads. Clean up only files created by this run.
  const lines = ['Vai trò\tTên đăng nhập\tMật khẩu\tHọ tên', ...accounts.map(a => [a.role, a.username, a.password, a.fullName].join('\t'))];
  await writeFile(accountFile, lines.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
  createdFiles.push(accountFile);
  try {
    await db.$transaction(async tx => {
      const sites = await createPeople(tx, users);
      for (const p of plans) {
        console.log(`Đang tạo ${p.code}…`);
        await populate(tx, p, sites, storage);
      }
    }, { timeout: 300_000 });
  } catch (error) {
    for (const file of createdFiles) await unlink(file).catch(() => console.warn('Không dọn được tệp mới:', file));
    throw error;
  }
  await fillTerms(db);
  await fillStatusGallery(db);
  console.log(`Đã tạo ${accounts.length} tài khoản, ${plans.length} kế hoạch và ${createdFiles.length - 1} PDF. Tài khoản ở apps/api/${accountFile}.`);
}

loadEnv();
const url = new URL(process.env.DATABASE_URL!);
if (process.env.NODE_ENV !== 'development' || !['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname !== '/edupractic') {
  throw new Error('Chỉ chạy demo trên cơ sở dữ liệu edupractic ở máy phát triển.');
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
try {
  await main(db);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
