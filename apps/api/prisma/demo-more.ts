// A second, larger set of fictional records: 50 students, 6 lecturers, 9 mentors and 4 plans at 9 schools.
// Never runs by itself. A database outside this machine needs the --live flag.
import { randomBytes, randomUUID } from 'node:crypto';
import { unlink, writeFile } from 'node:fs/promises';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { mondayOf } from '../src/common/format.ts';
import { finalScore, gradeFor, sideScore } from '../src/common/score.ts';
import { loadEnv } from '../src/env.ts';
import { PrismaClient, type PlanStatus, type Prisma, type ResultStatus, type Role } from '../src/generated/prisma/client.ts';
import { at, comments, requirements, schedule } from './demo-data.ts';

const accountFile = 'demo-more-accounts.local';
const sampleMark = '[Dữ liệu mẫu]';

const lecturers = [
  ['GVKT11', 'TS.', 'Hồ Thị Lan Hương'], ['GVKT12', 'ThS.', 'Nguyễn Đình Cường'], ['GVKT13', 'TS.', 'Cao Thị Mỹ Hạnh'],
  ['GVKT14', 'ThS.', 'Trương Quang Vinh'], ['GVKT15', 'ThS.', 'Đậu Thị Thanh Bình'], ['GVKT16', 'TS.', 'Phùng Văn Lộc'],
] as const;

// The dates follow the 2026-2027 school year of Nghe An (decision 3747/QD-UBND of 14 August 2026): pupils are at school from 5 September,
// the first term ends before 17 January and the year before 31 May. No plan covers Tet, 1 January or the Hung Kings day (16 April 2027).
// Every group is one major at one school. "lecturer" is the position in the list above.
const plans = [
  {
    code: 'DEMO-KT-26C', name: 'Kiến tập sư phạm THPT – Khóa 64, học kỳ I', year: '2026-2027', semester: 1, start: '2026-10-05', lastDay: 18, status: 'CLOSED', cohort: 64, size: 6,
    groups: [
      { major: '7140217', short: 'SPV', subject: 'Ngữ văn', lesson: 'Điểm nhìn của người kể chuyện', school: 'NA138', mentor: 'Bùi Ngọc Mai', lecturer: 0 },
      { major: '7140231', short: 'SPA', subject: 'Tiếng Anh', lesson: 'Giving opinions in a group discussion', school: 'NA147', mentor: 'Lê Quỳnh Trang', lecturer: 1 },
      { major: '7140211', short: 'SPL', subject: 'Vật lí', lesson: 'Vận tốc và đồ thị độ dịch chuyển', school: 'NA118', mentor: 'Đặng Hoàng Nam', lecturer: 2 },
    ],
  },
  {
    code: 'DEMO-KT-26D', name: 'Kiến tập sư phạm THPT – Khóa 65, đợt 2', year: '2026-2027', semester: 1, start: '2026-12-14', lastDay: 17, status: 'PUBLISHED', cohort: 65, size: 5,
    groups: [
      { major: '7140210', short: 'SPTH', subject: 'Tin học', lesson: 'Cấu trúc rẽ nhánh trong Python', school: 'NA117', mentor: 'Hồ Mạnh Hùng', lecturer: 3 },
      { major: '7140212', short: 'SPH', subject: 'Hóa học', lesson: 'Liên kết ion và liên kết cộng hóa trị', school: 'NA155', mentor: 'Phạm Hồng Nhung', lecturer: 4 },
      { major: '7140213', short: 'SPSI', subject: 'Sinh học', lesson: 'Trao đổi chất qua màng tế bào', school: 'NA196', mentor: 'Vương Thị Hòa', lecturer: 5 },
      { major: '7140218', short: 'SPSU', subject: 'Lịch sử', lesson: 'Các nền văn minh trên đất nước Việt Nam', school: 'NA124', mentor: 'Thái Bá Dũng', lecturer: 0 },
    ],
  },
  {
    code: 'DEMO-KT-27B', name: 'Kiến tập quan sát lớp học – Khóa 66, học kỳ II', year: '2026-2027', semester: 2, start: '2027-02-22', lastDay: 18, status: 'APPROVED', cohort: 66, size: 6,
    groups: [
      { major: '7140219', short: 'SPD', subject: 'Địa lí', lesson: 'Khí quyển và nhiệt độ không khí', school: 'NA301', mentor: 'Nguyễn Hữu Tài', lecturer: 1 },
      { major: '7140217', short: 'SPV', subject: 'Ngữ văn', lesson: 'Cảm hứng trữ tình trong thơ', school: 'NA302', mentor: 'Trần Thị Bảo Yến', lecturer: 2 },
    ],
  },
  { code: 'DEMO-KT-27C', name: 'Kiến tập công tác chủ nhiệm – Học kỳ II, đợt 2', year: '2026-2027', semester: 2, start: '2027-03-22', lastDay: 18, status: 'DRAFT', cohort: 0, size: 0, groups: [] },
] satisfies { status: PlanStatus; [key: string]: unknown }[];

const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hồ', 'Đặng', 'Võ', 'Hoàng', 'Phan', 'Đinh', 'Bùi', 'Cao', 'Trương', 'Đỗ', 'Dương', 'Thái', 'Lương'];
const women = ['Thị Hồng Anh', 'Ngọc Hân', 'Khánh Vy', 'Phương Thảo', 'Minh Thư', 'Thu Hiền', 'Hà My', 'Bảo Ngọc', 'Mai Hương', 'Thùy Dương', 'Ngọc Trâm', 'Hải Yến', 'Quỳnh Anh', 'Kim Oanh', 'Thanh Tâm', 'Hoài An', 'Diệu Linh', 'Như Quỳnh', 'Khánh Chi'];
const men = ['Văn Dũng', 'Minh Khang', 'Trọng Hiếu', 'Đức Anh', 'Nhật Minh', 'Gia Bảo', 'Văn Huy', 'Đăng Khoa', 'Quốc Bảo', 'Minh Quân', 'Anh Tuấn', 'Trung Kiên', 'Đức Long'];

const criteria = {
  LECTURER: ['Chất lượng phiếu dự giờ', 'Phân tích tình huống sư phạm', 'Báo cáo thu hoạch'],
  MENTOR: ['Tác phong và kỷ luật', 'Giao tiếp với học sinh', 'Tham gia hoạt động của trường'],
};
const kinds = ['LECTURER', 'MENTOR'] as const;
const scales = [
  { label: 'Xuất sắc', minScore: 9, isPassing: true }, { label: 'Giỏi', minScore: 8, isPassing: true }, { label: 'Khá', minScore: 7, isPassing: true },
  { label: 'Trung bình', minScore: 5, isPassing: true }, { label: 'Chưa đạt', minScore: 0, isPassing: false },
];
const journalWeeks = [
  {
    day: 4,
    content: 'Gặp ban giám hiệu, nhận lớp 10A1 và làm quen với giáo viên chủ nhiệm.\nDự một tiết chuyên môn, ghi lại tiến trình bài dạy và cách giáo viên đặt câu hỏi.\nTham gia giờ sinh hoạt lớp, hỗ trợ các tổ tổng kết thi đua tuần.',
    reflection: 'Giáo viên chờ khoảng năm giây sau mỗi câu hỏi, nhờ vậy nhiều em chịu phát biểu hơn. Em chưa rõ cách xử lý khi hai tổ có ý kiến trái ngược nhau.',
  },
  { day: 9, content: 'Chuẩn bị phiếu giao nhiệm vụ cho hoạt động trải nghiệm và góp ý cùng nhóm.', reflection: 'Phiếu càng ngắn gọn thì học sinh bắt tay vào việc càng nhanh.' },
];

const criterionKeys = ['LOOK', 'LAYOUT', 'EASE', 'FIT', 'CLEAR', 'FLOW', 'SPEED', 'STABLE', 'ACCURATE', 'TIME', 'EFFECT', 'REUSE'];
const opinions: Record<number, string[]> = {
  5: ['Giao diện dễ nhìn, em tìm lịch kiến tập rất nhanh.', 'Nộp minh chứng trên điện thoại tiện, không phải in giấy.', 'Theo dõi được cả nhóm trên một màn hình.', 'Nhật ký và nhận xét nằm một chỗ nên dễ xem lại.'],
  4: ['Dễ dùng, mong có thêm ứng dụng trên điện thoại.', 'Thông tin đầy đủ, phần thông báo nên gọn hơn.', 'Chấm điểm nhanh, nên có thêm mẫu nhận xét.', 'Bảng điểm rõ ràng, muốn xuất được file cho cả nhóm.'],
  3: ['Dùng được nhưng lần đầu mở trang hơi chậm.', 'Nhiều mục trong menu, người mới cần thời gian làm quen.', 'Nên có hướng dẫn ngắn cho từng vai trò.'],
  2: ['Mạng ở trường yếu nên tải tệp lên hay bị gián đoạn.', 'Chữ trong bảng còn nhỏ khi xem trên điện thoại.'],
};

interface Account { id: string; role: Role; username: string; fullName: string; password: string }
const accounts: Account[] = [];
function person(role: Role, username: string, fullName: string) {
  const id = randomUUID();
  accounts.push({ id, role, username: username.toLowerCase(), fullName, password: randomBytes(12).toString('base64url') });
  return id;
}

async function main(db: PrismaClient) {
  const codes = plans.map((plan) => plan.code);
  if (await db.internshipPlan.count({ where: { code: { in: codes } } })) throw new Error('Đã có dữ liệu mở rộng. Không nạp lần hai.');
  const holder = async (username: string) => (await db.user.findFirst({ where: { username } }))?.id ?? missing(`tài khoản ${username}`);
  const [manager, leader] = [await holder('demo.ql'), await holder('demo.ld')];
  const groups = plans.flatMap((plan) => plan.groups);
  const majors = new Map((await db.major.findMany({ where: { code: { in: groups.map((g) => g.major) }, isActive: true } })).map((row) => [row.code, row]));
  const schools = new Map((await db.hostSchool.findMany({ where: { code: { in: groups.map((g) => g.school) }, isActive: true } })).map((row) => [row.code, row]));
  const years = new Map((await db.academicYear.findMany()).map((row) => [row.name, row]));

  const lecturerIds = lecturers.map(([code, , fullName]) => person('LECTURER', code, fullName));
  const mentorIds = groups.map((group, i) => person('MENTOR', `demo.hd${i + 11}`, group.mentor));
  const classes: { id: string; code: string; name: string; majorId: string; cohort: string }[] = [];
  const profiles: Prisma.StudentProfileCreateManyInput[] = [];
  const studentIds = new Map<string, string[]>();
  let n = 0;
  for (const plan of plans) {
    for (const group of plan.groups) {
      const major = majors.get(group.major) ?? missing(`ngành ${group.major}`);
      const code = `${plan.cohort}A-${group.short}`;
      const known = await db.studentClass.findUnique({ where: { code } });
      const classId = known?.id ?? randomUUID();
      if (!known) classes.push({ id: classId, code, name: `${plan.cohort}A – ${major.name}`, majorId: major.id, cohort: `K${plan.cohort}` });
      studentIds.set(`${plan.code}/${group.school}`, Array.from({ length: plan.size }, (_, index) => {
        const isMan = n % 3 === 1;
        const given = isMan ? men : women;
        const fullName = `${surnames[(n * 5) % surnames.length]} ${given[(n * 4) % given.length]}`;
        const studentCode = `${plan.cohort}A${group.major.slice(1)}${String(index + 1).padStart(3, '0')}`;
        const userId = person('STUDENT', studentCode, fullName);
        profiles.push({
          userId, studentCode, classId, gender: isMan ? 'MALE' : 'FEMALE',
          dateOfBirth: new Date(Date.UTC(2005 + plan.cohort - 64, (n * 7 + 3) % 12, 1 + ((n * 17 + 4) % 28))),
        });
        n += 1;
        return userId;
      }));
    }
  }
  if (new Set(accounts.map((account) => account.fullName)).size !== accounts.length) throw new Error('Tên người dùng bị trùng.');
  const taken = await db.user.findMany({ where: { username: { in: accounts.map((account) => account.username) } }, select: { username: true } });
  if (taken.length) throw new Error(`Trùng tên đăng nhập: ${taken.map((user) => user.username).join(', ')}`);

  const joined = new Date('2026-09-14T01:00:00Z');
  const users: Prisma.UserCreateManyInput[] = [];
  for (const { id, username, fullName, password } of accounts) {
    users.push({
      id, username, fullName, email: `${username}@example.test`, status: 'ACTIVE', passwordHash: await hash(password),
      mustChangePassword: false, createdAt: joined, updatedAt: joined,
    });
  }

  const rows = {
    plans: [] as Prisma.InternshipPlanCreateManyInput[], history: [] as Prisma.PlanStatusHistoryCreateManyInput[], sites: [] as Prisma.PlanHostSchoolCreateManyInput[],
    levels: [] as Prisma.GradeLevelCreateManyInput[], rubric: [] as Prisma.EvaluationCriterionCreateManyInput[], items: [] as Prisma.EvidenceRequirementCreateManyInput[],
    delegations: [] as Prisma.DelegationCreateManyInput[], groups: [] as Prisma.InternshipGroupCreateManyInput[], enrollments: [] as Prisma.EnrollmentCreateManyInput[],
    memberships: [] as Prisma.GroupMembershipCreateManyInput[], activities: [] as Prisma.ActivityCreateManyInput[], attendance: [] as Prisma.AttendanceCreateManyInput[],
    feedbacks: [] as Prisma.FeedbackCreateManyInput[], journal: [] as Prisma.JournalEntryCreateManyInput[], submissions: [] as Prisma.SubmissionCreateManyInput[],
    evaluations: [] as Prisma.EvaluationCreateManyInput[], scores: [] as Prisma.EvaluationScoreCreateManyInput[], results: [] as Prisma.EnrollmentResultCreateManyInput[],
    notices: [] as Prisma.NotificationCreateManyInput[], recipients: [] as Prisma.NotificationRecipientCreateManyInput[], audit: [] as Prisma.AuditLogCreateManyInput[],
  };

  let serial = 0;
  let groupSerial = 0;
  for (const plan of plans) {
    const year = years.get(plan.year) ?? missing(`năm học ${plan.year}`);
    const planId = randomUUID();
    const day = (offset: number, hour = 9, minute = 0) => at(plan.start, offset, hour, minute);
    const isDraft = plan.status === 'DRAFT';
    const isClosed = plan.status === 'CLOSED';
    const isRunning = plan.status === 'PUBLISHED';
    // Plans that start later were prepared in December, so no record lies in the future.
    const prepared = (step: number) => (isClosed || isRunning ? day(-28 + step * 5) : at('2026-12-14', step * 3, 9));
    const steps: [PlanStatus, string, Date][] = [['DRAFT', manager, prepared(0)]];
    if (!isDraft) steps.push(['SUBMITTED', manager, prepared(1)], ['APPROVED', leader, prepared(2)]);
    if (isClosed || isRunning) steps.push(['PUBLISHED', manager, prepared(4)]);
    if (isClosed) steps.push(['CLOSED', manager, day(21)]);
    rows.plans.push({
      id: planId, code: plan.code, name: plan.name, academicYearId: year.id, semester: plan.semester, startDate: new Date(plan.start), endDate: day(plan.lastDay, 7),
      objectives: 'Rèn luyện kỹ năng quan sát giờ dạy, quản lý lớp và giao tiếp sư phạm tại trường THPT.',
      content: 'Bố trí theo khung thời gian năm học 2026-2027 của tỉnh Nghệ An (Quyết định 3747/QĐ-UBND). Tuần 1 nhận lớp và dự giờ. Tuần 2 hỗ trợ hoạt động trải nghiệm. Tuần 3 sinh hoạt tổ chuyên môn và nộp báo cáo.',
      status: plan.status, lecturerWeight: 40, mentorWeight: 60, submittedById: isDraft ? null : manager, approvedById: isDraft ? null : leader,
      createdAt: prepared(0), updatedAt: steps.at(-1)![2],
    });
    steps.forEach(([toStatus, actorId, createdAt], i) => rows.history.push({ planId, fromStatus: steps[i - 1]?.[0] ?? null, toStatus, actorId, createdAt }));
    rows.audit.push({ action: 'demo.import', label: 'Nạp dữ liệu mô phỏng cho đợt {code}', params: { code: plan.code }, planId, entityId: planId, entityType: 'plan' });
    const levels = scales.map((scale) => ({ ...scale, id: randomUUID(), planId }));
    const rubric = kinds.flatMap((evaluatorKind) => criteria[evaluatorKind].map((name, sortOrder) => ({
      id: randomUUID(), planId, evaluatorKind, name, maxScore: [3, 3, 4][sortOrder]!, sortOrder,
    })));
    const items = requirements.map(({ day: due, ...item }) => ({ ...item, id: randomUUID(), planId, dueAt: day(Math.min(due, plan.lastDay), 22) }));
    rows.levels.push(...levels);
    rows.rubric.push(...rubric);
    rows.items.push(...items);

    const members: string[] = [];
    for (const [g, group] of plan.groups.entries()) {
      const school = schools.get(group.school) ?? missing(`trường ${group.school}`);
      const [lecturerId, mentorId] = [lecturerIds[group.lecturer]!, mentorIds[groupSerial]!];
      groupSerial += 1;
      const [delegationId, groupId] = [randomUUID(), randomUUID()];
      rows.sites.push({ planId, hostSchoolId: school.id, quota: 8, status: 'CONFIRMED', confirmedById: manager, confirmedAt: prepared(2), note: 'Sinh viên mang thẻ và sổ dự giờ.' });
      rows.delegations.push({ id: delegationId, planId, code: `ĐKT-0${g + 1}`, hostSchoolId: school.id });
      rows.groups.push({ id: groupId, planId, delegationId, name: `Nhóm 0${g + 1} – ${group.subject}`, lecturerId, mentorId });
      const lessons = schedule.map((slot, i) => {
        const on = Math.min(slot.day, plan.lastDay);
        const id = randomUUID();
        const done = isClosed || (isRunning && slot.day < 14);
        const endAt = day(on, slot.hour + 1, 30);
        rows.activities.push({
          id, groupId, title: i === 1 ? `Dự giờ: ${group.lesson}` : slot.title, description: slot.task, location: slot.room,
          startAt: day(on, slot.hour), endAt, status: done ? 'COMPLETED' : 'PLANNED', createdAt: prepared(3), updatedAt: done ? endAt : prepared(3),
        });
        return { id, done, endAt };
      });

      for (const [index, studentId] of studentIds.get(`${plan.code}/${group.school}`)!.entries()) {
        const k = serial;
        serial += 1;
        members.push(studentId);
        const enrollmentId = randomUUID();
        const enrollment: Prisma.EnrollmentCreateManyInput = {
          id: enrollmentId, planId, studentId, groupId, groupedAt: prepared(3), status: 'CONFIRMED', createdAt: prepared(2), updatedAt: prepared(3),
        };
        rows.enrollments.push(enrollment);
        rows.memberships.push({ enrollmentId, groupId, joinedAt: prepared(3) });
        if (!isClosed && !isRunning) continue;

        for (const [j, lesson] of lessons.entries()) {
          if (!lesson.done) continue;
          const status = (k + j) % 17 === 5 ? 'EXCUSED' : (k * 3 + j) % 29 === 7 ? 'ABSENT' : 'PRESENT';
          rows.attendance.push({
            activityId: lesson.id, enrollmentId, status, recordedById: mentorId, recordedAt: lesson.endAt,
            note: status === 'EXCUSED' ? 'Có đơn xin phép.' : status === 'ABSENT' ? 'Vắng, chưa báo với giáo viên hướng dẫn.' : null,
          });
        }
        rows.feedbacks.push({
          enrollmentId, activityId: lessons[1]!.id, authorId: mentorId, authorKind: 'MENTOR', status: 'SENT', content: comments[k % comments.length]!,
          createdAt: day(3, 16), updatedAt: day(3, 16), sentAt: day(3, 16),
        });
        journalWeeks.slice(0, isClosed ? 2 : 2 - (index % 2)).forEach((entry, j, shown) => {
          const isOpen = isRunning && j === shown.length - 1;
          rows.journal.push({
            enrollmentId, weekStart: mondayOf(new Date(day(entry.day).toISOString().slice(0, 10))),
            content: entry.content.split('\n').map((line) => `<p>${line}</p>`).join(''), contentText: entry.content, reflection: entry.reflection,
            status: isOpen ? 'SUBMITTED' : 'CONFIRMED', submittedAt: day(entry.day, 20), createdAt: day(entry.day, 19), updatedAt: day(entry.day, 20),
            reviewedById: isOpen ? null : mentorId, reviewedAt: isOpen ? null : day(entry.day + 1, 10), reviewComment: isOpen ? null : 'Đã xem, ghi chép đầy đủ.',
          });
        });

        // The running plan shows every step of the process, one student per step.
        for (const [i, item] of items.entries()) {
          if (isRunning && (i === 0 ? index === 4 : index > 2)) continue;
          const status = isClosed || index < 2 || (i === 0 && index === 2) ? 'CONFIRMED' : i === 0 && g % 2 ? 'NEEDS_REVISION' : 'SUBMITTED';
          const submittedAt = i === 0 ? day(5, 16) : day(isClosed ? 17 : 9, 17);
          const reviewedAt = status === 'SUBMITTED' ? null : i === 0 ? day(7, 11) : day(isClosed ? 18 : 10, 9);
          rows.submissions.push({
            planId, enrollmentId, requirementId: item.id, attemptNo: 1, status, submittedAt, reviewedAt, reviewedById: reviewedAt ? (i === 0 ? mentorId : lecturerId) : null,
            note: i === 0 ? `Em gửi phiếu dự giờ bài “${group.lesson}”.` : 'Em nộp báo cáo thu hoạch.',
            reviewComment: status === 'NEEDS_REVISION' ? 'Bổ sung thời lượng từng hoạt động và ví dụ về câu trả lời của học sinh.' : reviewedAt ? 'Hồ sơ đầy đủ, đúng yêu cầu.' : null,
          });
        }

        const totals = { LECTURER: 0, MENTOR: 0 };
        for (const [side, evaluatorKind] of kinds.entries()) {
          const isSubmitted = isClosed || index < 2 || (index === 2 && side === 0);
          const isDrafted = isRunning && index === 3 && side === 0;
          if (!isSubmitted && !isDrafted) continue;
          const own = rubric.filter((criterion) => criterion.evaluatorKind === evaluatorKind);
          const base = k === 9 ? 4.1 : 5.9 + ((k * 13 + 7) % 37) / 10;
          const values = own.map((criterion, j) => Math.min(criterion.maxScore, Math.round((base + (((k + side * 3 + j * 4) % 9) - 4) / 6) * criterion.maxScore) / 10));
          totals[evaluatorKind] = sideScore(values, own.map((criterion) => criterion.maxScore));
          const evaluationId = randomUUID();
          const when = isClosed ? day(18, 14 + side) : day(11, 14 + side);
          rows.evaluations.push({
            id: evaluationId, planId, enrollmentId, evaluatorKind, evaluatorId: side === 0 ? lecturerId : mentorId, status: isSubmitted ? 'SUBMITTED' : 'DRAFT',
            submittedAt: isSubmitted ? when : null, totalScore: isSubmitted ? totals[evaluatorKind] : null, createdAt: when, updatedAt: when,
            comment: totals[evaluatorKind] < 5 ? 'Cần rèn thêm kỹ năng tổ chức hoạt động và phân tích tình huống.' :
              side === 0 ? 'Biết liên hệ kiến thức đã học với tình huống trên lớp.' : 'Phối hợp tốt với giáo viên, chủ động hỗ trợ học sinh.',
          });
          own.forEach((criterion, j) => {
            if (isSubmitted || j < 2) rows.scores.push({ evaluationId, criterionId: criterion.id, planId, evaluatorKind, score: values[j]! });
          });
        }
        if (!isClosed && index > 1) continue;
        const score = finalScore(totals.LECTURER, totals.MENTOR, 40, 60);
        const grade = gradeFor(score, levels)!;
        const status: ResultStatus = isClosed || (index === 0 && g < 2) ? 'PUBLISHED' : index === 0 ? 'AGGREGATED' : g % 2 ? 'HELD' : 'AGGREGATED';
        const publishedAt = status === 'PUBLISHED' ? (isClosed ? day(18, 17) : day(12, 9)) : null;
        rows.results.push({
          planId, enrollmentId, lecturerScore: totals.LECTURER, mentorScore: totals.MENTOR, finalScore: score, gradeLevelId: grade.id, status, publishedAt,
          aggregatedById: mentorId, aggregatedAt: isClosed ? day(18, 15) : day(11, 15), holdReason: status === 'HELD' ? 'Chờ xác minh số tiết dự giờ với nhà trường.' : null,
        });
        if (publishedAt) {
          enrollment.status = grade.isPassing ? 'COMPLETED' : 'NOT_COMPLETED';
          enrollment.updatedAt = publishedAt;
        }
      }
    }
    if (isClosed || isRunning) {
      const id = randomUUID();
      const sentAt = isClosed ? day(18, 17) : day(-3, 9);
      rows.notices.push({
        id, senderId: manager, status: 'SENT', targetRole: 'STUDENT', targetPlanId: planId, createdAt: sentAt, sentAt,
        title: isClosed ? 'Đã công bố kết quả kiến tập' : 'Chuẩn bị cho ngày đầu kiến tập',
        content: isClosed ? 'Sinh viên xem điểm từng phần và xếp loại trong mục Kết quả.' : 'Các nhóm có mặt tại phòng hội đồng của trường tiếp nhận lúc 8 giờ sáng thứ Hai. Mang theo thẻ sinh viên và sổ dự giờ.',
      });
      members.forEach((userId, i) => rows.recipients.push({ notificationId: id, userId, readAt: i % 4 ? new Date(sentAt.getTime() + i * 600_000) : null }));
    }
  }

  // Every sample rating carries the mark in its comment, so it can be told from what real people answered.
  const ratings: Prisma.SiteRatingCreateManyInput[] = [];
  const ratingScores: Prisma.SiteRatingScoreCreateManyInput[] = [];
  accounts.forEach(({ id: userId, role }, i) => {
    if (i % 6 === 4) return;
    const stars = [5, 4, 4, 3, 5, 4, 2, 5, 4, 3, 4][(i * 7) % 11]!;
    const id = randomUUID();
    const when = at('2026-12-20', i % 7, 8 + (i % 12), (i * 13) % 60);
    const pool = opinions[stars]!;
    ratings.push({ id, userId, role, stars, comment: `${sampleMark} ${pool[i % pool.length]}`, createdAt: when, updatedAt: when });
    criterionKeys.forEach((criterion, j) => ratingScores.push({ ratingId: id, criterion, stars: Math.max(1, Math.min(5, stars + [0, 0, 1, 0, -1, 0, 0][(i * 3 + j * 5) % 7]!)) }));
  });

  const lines = ['Vai trò\tTên đăng nhập\tMật khẩu\tHọ tên', ...accounts.map((a) => [a.role, a.username, a.password, a.fullName].join('\t'))];
  await writeFile(accountFile, lines.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
  try {
    await db.$transaction(async (tx) => {
      await tx.user.createMany({ data: users });
      await tx.userRole.createMany({ data: accounts.map(({ id, role }) => ({ userId: id, role, grantedAt: joined })) });
      await tx.lecturerProfile.createMany({ data: lecturers.map(([lecturerCode, academicTitle], i) => ({ userId: lecturerIds[i]!, lecturerCode, academicTitle })) });
      await tx.mentorProfile.createMany({ data: groups.map((group, i) => ({ userId: mentorIds[i]!, hostSchoolId: schools.get(group.school)!.id, position: `Giáo viên ${group.subject}` })) });
      await tx.studentClass.createMany({ data: classes });
      await tx.studentProfile.createMany({ data: profiles });
      await tx.internshipPlan.createMany({ data: rows.plans });
      await tx.planStatusHistory.createMany({ data: rows.history });
      await tx.planHostSchool.createMany({ data: rows.sites });
      await tx.gradeLevel.createMany({ data: rows.levels });
      await tx.evaluationCriterion.createMany({ data: rows.rubric });
      await tx.evidenceRequirement.createMany({ data: rows.items });
      await tx.delegation.createMany({ data: rows.delegations });
      await tx.internshipGroup.createMany({ data: rows.groups });
      await tx.enrollment.createMany({ data: rows.enrollments });
      await tx.groupMembership.createMany({ data: rows.memberships });
      await tx.activity.createMany({ data: rows.activities });
      await tx.attendance.createMany({ data: rows.attendance });
      await tx.feedback.createMany({ data: rows.feedbacks });
      await tx.journalEntry.createMany({ data: rows.journal });
      await tx.submission.createMany({ data: rows.submissions });
      await tx.evaluation.createMany({ data: rows.evaluations });
      await tx.evaluationScore.createMany({ data: rows.scores });
      await tx.enrollmentResult.createMany({ data: rows.results });
      await tx.notification.createMany({ data: rows.notices });
      await tx.notificationRecipient.createMany({ data: rows.recipients });
      await tx.siteRating.createMany({ data: ratings });
      await tx.siteRatingScore.createMany({ data: ratingScores });
      await tx.auditLog.createMany({ data: rows.audit });
    }, { timeout: 120_000, maxWait: 20_000 });
  } catch (error) {
    await unlink(accountFile);
    throw error;
  }
  console.log(`Đã tạo ${profiles.length} sinh viên, ${lecturers.length} giảng viên, ${groups.length} giáo viên cơ sở, ${plans.length} kế hoạch, ${ratings.length} đánh giá web. Tài khoản ở apps/api/${accountFile}.`);
}

function missing(what: string): never {
  throw new Error(`Thiếu ${what} trong cơ sở dữ liệu.`);
}

loadEnv();
const url = new URL(process.env.DATABASE_URL!);
if (!['127.0.0.1', 'localhost'].includes(url.hostname) && !process.argv.includes('--live')) {
  throw new Error('Cơ sở dữ liệu không nằm trên máy này. Thêm --live nếu thật sự muốn nạp.');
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
