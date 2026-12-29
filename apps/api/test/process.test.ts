// What happens while a placement runs: own details, forms, check-in, journal, messages, directives, the proposed grade and the comparison.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { dayFromNow, hoursFromNow, startServer } from './server.ts';
import { createDraft, createPeople, idOf } from './world.ts';

const server = await startServer('process');
const { admin, db } = server;
const { academicYearId, classId, schools, lecturers, mentors, students, manager, leader } = await createPeople(server);
type Person = typeof admin;
const [lecturer, otherLecturer] = lecturers.map((row) => row.client) as [Person, Person];
const [mentor, otherMentor] = mentors.map((row) => row.client) as [Person, Person];
const [first, second, third] = students.map((row) => row.client) as [Person, Person, Person];
const outsiders = [otherLecturer, otherMentor, third];
const inbox = async (person: Person): Promise<any[]> => (await person.get('/notifications/inbox?pageSize=200')).data;
const titles = async (person: Person) => (await inbox(person)).map((row) => row.title as string);

const planId = await createDraft(manager, academicYearId, 'KH-01');
for (const hostSchoolId of schools) await manager.post(`/plans/${planId}/host-schools`, { hostSchoolId, quota: 5 });
await manager.post(`/plans/${planId}/enrollments`, { studentIds: students.map((s) => s.id) });
const requirementId = await idOf(manager, `/plans/${planId}/requirements`, () => true);
// Already past its deadline, and reviewed by the school mentor.
await manager.post(`/plans/${planId}/requirements`, { title: 'Báo cáo thu hoạch', dueAt: hoursFromNow(-24), isMandatory: false, reviewerKind: 'MENTOR' });
const reportId = await idOf(manager, `/plans/${planId}/requirements`, (row) => row.title === 'Báo cáo thu hoạch');

const form = (fields: Record<string, string>, file?: File) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  if (file) data.append('file', file);
  return data;
};
/** Every cell of an exported workbook, as a person reads it. */
async function cellsOf(file: Buffer): Promise<string[]> {
  const { Workbook } = createRequire(import.meta.url)('exceljs') as typeof import('exceljs');
  const book = new Workbook();
  await book.xlsx.load(file as never);
  const cells: string[] = [];
  book.worksheets[0]!.eachRow((row) => row.eachCell((cell) => cells.push(cell.text)));
  return cells;
}
const pdf = (name: string) => new File([`%PDF-1.4\n${name}`], name, { type: 'application/pdf' });

// The first two students are in the first group, the third one is in a group of the other school.
let groupId: string;
let otherGroupId: string;
const enrollmentOf = new Map<Person, string>();

test('the leader gives directions while a plan is reviewed, and the office answers', async () => {
  const url = `/plans/${planId}/directives`;
  const directive = { kind: 'ADJUSTMENT', content: 'Giãn lịch dự giờ sang tuần ba' };
  await leader.refused(422, 'POST', url, directive, 'PLAN_LOCKED');
  await manager.post(`/plans/${planId}/submit`);
  await manager.refused(403, 'POST', url, directive);
  await leader.refused(400, 'POST', url, { kind: 'ADJUSTMENT', content: ' ' });
  const { id } = await leader.post(url, directive);
  assert.equal((await inbox(manager))[0].title, 'Lãnh đạo yêu cầu điều chỉnh');
  assert.ok((await manager.get('/dashboard')).tasks.some((task: any) => task.title === '1 ý kiến chỉ đạo chưa phản hồi'));

  await leader.refused(403, 'POST', `/directives/${id}/answer`, { answer: 'x' });
  await manager.post(`/directives/${id}/answer`, { answer: 'Đã giãn lịch' });
  await manager.refused(409, 'POST', `/directives/${id}/answer`, { answer: 'Lần hai' }, 'STATE_CHANGED');
  const [row] = (await leader.get(url)).data;
  assert.deepEqual([row.kind, row.author, row.answer, row.answeredBy], ['ADJUSTMENT', 'Lê Văn Lãnh Đạo', 'Đã giãn lịch', 'Trần Thị Quản Lý']);
  assert.ok((await titles(leader)).includes('Ý kiến chỉ đạo đã được phản hồi'));
  for (const person of [lecturer, mentor, first]) await person.refused(403, 'GET', url);
});

test('the office hands out the forms of a plan', async () => {
  const url = `/plans/${planId}/documents`;
  const report = { category: 'REPORT_FORM', title: 'Mẫu báo cáo thu hoạch', requirementId };
  // The plan is waiting for the leader's decision.
  await manager.refused(422, 'POST', url, form(report, pdf('mau.pdf')), 'PLAN_LOCKED');
  await leader.post(`/plans/${planId}/approve`);
  assert.equal(await manager.refused(422, 'POST', url, form(report)), 'Vui lòng chọn một tệp.');
  await manager.refused(400, 'POST', url, form({ ...report, category: 'KHAC' }, pdf('mau.pdf')));
  await manager.refused(422, 'POST', url, form(report, new File(['MZ...'], 'mau.pdf')));
  await manager.post(url, form(report, pdf('Mẫu báo cáo.pdf')));
  await manager.post(url, form({ category: 'JOURNAL_FORM', title: 'Mẫu nhật ký' }, pdf('Mẫu nhật ký.pdf')));
  assert.deepEqual((await leader.get(url)).data.map((d: any) => [d.title, d.requirementTitle]), [['Mẫu nhật ký', null], ['Mẫu báo cáo thu hoạch', 'Nhật ký kiến tập']]);
  await leader.refused(403, 'POST', url, form({ category: 'GUIDE', title: 'x' }, pdf('x.pdf')));
});

test('the plan is published with its groups', async () => {
  for (const row of (await manager.get(`/plans/${planId}/enrollments`)).data) {
    await manager.post(`/enrollments/${row.id}/confirm`);
    enrollmentOf.set(students.find((s) => s.id === row.studentId)!.client, row.id);
  }
  const groups: string[] = [];
  for (const [index, hostSchoolId] of schools.entries()) {
    await manager.post(`/plans/${planId}/host-schools/${hostSchoolId}/confirm`);
    const code = `ĐK0${index + 1}`;
    await manager.post(`/plans/${planId}/delegations`, { code, hostSchoolId });
    const delegationId = await idOf(manager, `/plans/${planId}/delegations`, (d) => d.code === code);
    groups.push((await manager.post(`/delegations/${delegationId}/groups`, { name: `Nhóm 0${index + 1}`, lecturerId: lecturers[index]!.id, mentorId: mentors[index]!.id })).id);
  }
  [groupId, otherGroupId] = groups as [string, string];
  await manager.post(`/groups/${groupId}/members`, { enrollmentIds: [enrollmentOf.get(first), enrollmentOf.get(second)] });
  await manager.post(`/groups/${otherGroupId}/members`, { enrollmentIds: [enrollmentOf.get(third)] });
  await manager.post(`/plans/${planId}/publish`);
});

test('everyone keeps their own details up to date, and only those', async () => {
  for (const person of [admin, manager, leader, lecturer, mentor, first]) {
    const before = await person.get('/profile');
    const email = `${before.username}@truong.edu.vn`;
    await person.patch('/profile', { email, phone: '0988', position: 'Tổ trưởng Toán', fullName: 'Tên Khác', roles: ['ADMIN'], studentCode: 'X' });
    assert.deepEqual(await person.get('/profile'), { ...before, email, phone: '0988', position: person === mentor ? 'Tổ trưởng Toán' : null });
  }
  assert.equal((await mentor.get('/profile')).hostSchoolName, 'Trường THPT Nguyễn Đức Cảnh');
  await mentor.refused(409, 'PATCH', '/profile', { email: 'quanly@truong.edu.vn', phone: '', position: '' }, 'DUPLICATE');
});

test('a supervisor shares files with their own group, and only that group can read them', async () => {
  const url = `/plans/${planId}/documents`;
  await lecturer.refused(422, 'POST', url, form({ category: 'GUIDE', title: 'Gửi cả đợt' }, pdf('a.pdf')));
  await lecturer.refused(404, 'POST', url, form({ category: 'GUIDE', title: 'Nhóm khác', groupId: otherGroupId }, pdf('a.pdf')));
  await lecturer.refused(422, 'POST', url, form({ category: 'GUIDE', title: 'Gắn hạng mục', groupId, requirementId }, pdf('a.pdf')));
  const { id } = await lecturer.post(url, form({ category: 'GUIDE', title: 'Hướng dẫn dự giờ', groupId }, pdf('Hướng dẫn.pdf')));
  const [notice] = await inbox(first);
  assert.deepEqual([notice.title, notice.content], ['Tài liệu mới: Hướng dẫn dự giờ', 'Phạm Minh Đức đã gửi tài liệu cho bạn.']);

  assert.equal((await first.get(url)).meta.total, 3);
  assert.equal((await third.get(url)).meta.total, 2);
  const file = await first.call('GET', `/documents/${id}/download`);
  assert.equal(file.body.toString(), '%PDF-1.4\nHướng dẫn.pdf');
  assert.match(file.headers.get('content-disposition')!, /^attachment/);
  for (const outsider of outsiders) await outsider.refused(404, 'GET', `/documents/${id}/download`);

  // The evidence item carries the form it has to follow.
  const item = (await first.get(`/enrollments/${enrollmentOf.get(first)}/submissions`)).data.find((row: any) => row.id === requirementId);
  assert.deepEqual(item.templates.map((row: any) => row.title), ['Mẫu báo cáo thu hoạch']);
  await first.get(`/documents/${item.templates[0].id}/download`);

  await first.refused(403, 'DELETE', `/documents/${id}`);
  await mentor.refused(422, 'DELETE', `/documents/${id}`);
  await lecturer.refused(422, 'DELETE', `/documents/${item.templates[0].id}`);
  await lecturer.delete(`/documents/${id}`);
  await first.refused(404, 'GET', `/documents/${id}/download`);
  assert.equal((await first.get(url)).meta.total, 2);
});

test('a student checks in once, near the time, and the supervisor still decides', async () => {
  const add = (title: string, from: number, to: number) =>
    mentor.post(`/plans/${planId}/activities`, { title, startAt: hoursFromNow(from), endAt: hoursFromNow(to), groupIds: [groupId] });
  await add('Sinh hoạt chuyên môn', -0.1, 0.1);
  await add('Dự giờ tuần sau', 24 * 6, 24 * 6 + 1);
  const activity = async (person: Person, title: string) => (await person.get(`/plans/${planId}/activities?search=${encodeURIComponent(title)}`)).data[0];
  const now = await activity(first, 'Sinh hoạt chuyên môn');
  const later = await activity(first, 'Dự giờ tuần sau');
  assert.deepEqual(now.mine, { status: null, checkedInAt: null, canCheckIn: true });
  assert.equal(later.mine.canCheckIn, false);
  assert.equal((await activity(lecturer, 'Sinh hoạt chuyên môn')).mine, null);

  await first.refused(422, 'POST', `/activities/${later.id}/check-in`);
  await third.refused(404, 'POST', `/activities/${now.id}/check-in`);
  const twice = await Promise.all([first.call('POST', `/activities/${now.id}/check-in`), first.call('POST', `/activities/${now.id}/check-in`)]);
  assert.deepEqual(twice.map((answer) => answer.status).sort(), [204, 409]);
  const [own, other] = (await mentor.get(`/activities/${now.id}/attendances`)).data;
  assert.ok(own.checkedInAt);
  assert.deepEqual([own.status, other.checkedInAt], [null, null]);

  const items = [{ enrollmentId: enrollmentOf.get(first), status: 'PRESENT' }, { enrollmentId: enrollmentOf.get(second), status: 'ABSENT' }];
  await mentor.put(`/activities/${now.id}/attendances`, { items });
  assert.equal((await activity(first, 'Sinh hoạt chuyên môn')).mine.status, 'PRESENT');
  assert.match(await second.refused(422, 'POST', `/activities/${now.id}/check-in`), /đã điểm danh/);
  await mentor.post(`/activities/${now.id}/complete`);
});

test('the journal goes from the student to the mentor, and the lecturer checks it', async () => {
  const url = `/enrollments/${enrollmentOf.get(first)}/journal`;
  const list = `/plans/${planId}/journal`;
  const entry = (weekStart: string, content = 'Dự giờ tiết 2 lớp 10A1') => ({ weekStart, content, reflection: 'Cần chuẩn bị kỹ hơn' });
  await first.refused(422, 'POST', url, entry(dayFromNow(7)));
  await first.refused(422, 'POST', url, entry(dayFromNow(-40)));
  await first.refused(400, 'POST', url, entry('hôm qua'));
  await second.refused(404, 'POST', url, entry(dayFromNow(0)));
  const { id } = await first.post(url, entry(dayFromNow(0)));
  await first.refused(409, 'POST', url, entry(dayFromNow(0)), 'DUPLICATE');
  const { id: other } = await first.post(url, entry(dayFromNow(-7), 'Chủ nhiệm lớp'));
  await first.refused(409, 'PATCH', `/journal/${other}`, entry(dayFromNow(0)), 'DUPLICATE');

  // Any day stands for its whole week, counted from the week in which the placement starts.
  const weeks = (await first.get(list)).data;
  const monday = new Date(weeks[0].weekStart);
  assert.deepEqual([weeks[0].week - weeks[1].week, monday.getUTCDay(), weeks.map((row: any) => row.id)], [1, 1, [id, other]]);
  await first.refused(409, 'POST', url, entry(new Date(monday.getTime() + 6 * 86_400_000).toISOString().slice(0, 10)), 'DUPLICATE');

  // A draft belongs to the student alone.
  for (const person of [lecturer, mentor, manager]) assert.equal((await person.get(list)).meta.total, 0);
  await mentor.refused(404, 'POST', `/journal/${id}/confirm`, {});
  assert.equal((await first.get(list)).data[0].canEdit, true);
  await first.post(`/journal/${id}/submit`);
  await first.refused(422, 'PATCH', `/journal/${id}`, entry(dayFromNow(0), 'Sửa lén'));
  await first.refused(422, 'DELETE', `/journal/${id}`);
  assert.equal((await inbox(mentor))[0].title, 'Nhật ký chờ xác nhận');

  for (const outsider of outsiders) assert.equal((await outsider.get(list)).meta.total, 0);
  for (const outsider of [otherLecturer, otherMentor]) await outsider.refused(404, 'POST', `/journal/${id}/request-revision`, { reason: 'x' });
  await lecturer.refused(403, 'POST', `/journal/${id}/confirm`, {});
  await mentor.refused(403, 'POST', `/journal/${id}/check`, {});
  await mentor.refused(400, 'POST', `/journal/${id}/request-revision`, {}, 'REASON_REQUIRED');

  await lecturer.post(`/journal/${id}/check`, { comment: 'Nêu rõ phương pháp' });
  await mentor.post(`/journal/${id}/request-revision`, { reason: 'Ghi rõ tên giáo viên dạy' });
  assert.equal((await inbox(first))[0].title, 'Nhật ký cần sửa');
  assert.ok((await first.get(`/dashboard?planId=${planId}`)).tasks.some((task: any) => task.page === 'journal' && task.badge === 'NEEDS_REVISION'));
  await first.patch(`/journal/${id}`, entry(dayFromNow(0), 'Dự giờ cô Lan, lớp 10A1'));
  await first.post(`/journal/${id}/submit`);
  // What is handed in again has to be checked again.
  let [row] = (await lecturer.get(`${list}?mine=1`)).data;
  assert.deepEqual([row.status, row.checkedAt, row.canCheck, row.canConfirm], ['SUBMITTED', null, true, false]);
  const answers = await Promise.all([mentor.call('POST', `/journal/${id}/confirm`, {}), mentor.call('POST', `/journal/${id}/confirm`, {})]);
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [204, 409]);
  await lecturer.post(`/journal/${id}/check`, {});
  assert.equal((await lecturer.get(`${list}?mine=1`)).meta.total, 0);
  [row] = (await first.get(`${list}?status=CONFIRMED`)).data;
  assert.deepEqual([row.reviewedBy, row.checkedBy, row.canEdit], ['Đỗ Văn Cơ Sở 1', 'TS. Phạm Minh Đức', false]);

  await first.delete(`/journal/${other}`);
  // The file holds words and Vietnamese dates, not status codes or UTC times.
  const journal = await cellsOf(await leader.get(`${list}/export?format=xlsx`));
  for (const text of ['Đã xác nhận', row.weekStart.split('-').reverse().join('/')]) assert.ok(journal.some((cell) => cell.includes(text)), text);
  for (const url of [list, `/plans/${planId}/activities`, `/plans/${planId}/enrollments`, `/plans/${planId}/results`, `/plans/${planId}/submissions`, '/plans', '/users', '/audit-logs', '/lecturers']) {
    const codes = (await cellsOf(await manager.get(`${url}/export?format=xlsx`))).filter((text) => /^[A-Z]+(_[A-Z]+)+$|^(DRAFT|SUBMITTED|CONFIRMED|ONGOING|UPCOMING|OVERDUE|COMPLETED|ACTIVE|PENDING|NONE|MANAGER|STUDENT)$|^\d{4}-\d\d-\d\d/.test(text));
    assert.deepEqual(codes, [], url);
  }
  const { progress } = await manager.get(`/plans/${planId}/reports/summary`);
  assert.deepEqual(progress.find((m: any) => m.key === 'journals'), { key: 'journals', label: 'Nhật ký đã được xác nhận', done: 1, total: 1 });
});

test('a journal text keeps lists and small pictures, and nothing that could run', async () => {
  const url = `/enrollments/${enrollmentOf.get(first)}/journal`;
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const img = `<img src="data:image/png;base64,${png}" alt="Lớp học">`;
  const save = (content: string) => ({ weekStart: dayFromNow(-7), content });
  for (const empty of ['', '<p></p>', '<p>&nbsp;</p>', img, '<script>alert(1)</script>']) await first.refused(422, 'POST', url, save(empty));
  await first.refused(422, 'POST', url, save(`<p>x</p>${img.repeat(6)}`));
  await first.refused(422, 'POST', url, save(`<p>${'a'.repeat(5001)}</p>`));
  const large = Buffer.concat([Buffer.from(png, 'base64'), Buffer.alloc(201 * 1024)]).toString('base64');
  await first.refused(422, 'POST', url, save(`<p>x</p><img src="data:image/png;base64,${large}">`));

  const bad = '<script>alert(1)</script><img src="https://x.vn/a.png"><img src="data:image/svg+xml;base64,PHN2Zz4="><img src="data:image/png;base64,PHN2Zz4="><a href="javascript:alert(1)">bấm</a>';
  const { id } = await first.post(url, save(`<h3 onclick="x()" style="color:red">Việc A &lt; B</h3><ul><li><p>Dự giờ</p></li><li><p>Chấm bài</p></li></ul>${img}${bad}`));
  const { content, contentText } = await first.get(`/journal/${id}`);
  assert.match(content, /^<h3>Việc A &lt; B<\/h3><ul><li><p>Dự giờ<\/p><\/li><li><p>Chấm bài<\/p><\/li><\/ul><img src="data:image\/webp;base64,UklGR/);
  assert.equal(content.split('<img').length, 2);
  assert.doesNotMatch(content, /script|javascript|onclick|style|svg|x\.vn/);
  assert.equal(contentText, 'Việc A < B\n• Dự giờ\n• Chấm bài\nbấm\n[1 ảnh]');
  const [row] = (await first.get(`/plans/${planId}/journal`)).data.filter((one: any) => one.id === id);
  assert.deepEqual([row.contentText, 'content' in row], [contentText, false]);

  // Five pictures of a normal size fit in one request.
  const photo = Buffer.concat([Buffer.from(png, 'base64'), Buffer.alloc(150 * 1024)]).toString('base64');
  await first.patch(`/journal/${id}`, save(`<p>Đủ ảnh</p>${`<img src="data:image/png;base64,${photo}">`.repeat(5)}`));
  const stored = (await first.get(`/journal/${id}`)).content as string;
  assert.deepEqual([stored.split('data:image/webp;').length, stored.includes('image/png')], [6, false]);
  // What was read is saved again without loss.
  await first.patch(`/journal/${id}`, save(stored));
  assert.equal((await first.get(`/journal/${id}`)).content, stored);
  await first.refused(422, 'PATCH', `/journal/${id}`, save(`<p>x</p><img src="data:image/png;base64,${Buffer.from(png, 'base64').subarray(0, 20).toString('base64')}">`));
  // A draft is the student's alone.
  for (const person of [mentor, lecturer, second]) await person.refused(404, 'GET', `/journal/${id}`);
  await first.delete(`/journal/${id}`);
});

test('a student asks, the supervisors answer, and nobody else listens in', async () => {
  const threads = `/plans/${planId}/threads`;
  const own = enrollmentOf.get(first)!;
  const [thread] = (await first.get(threads)).data;
  assert.deepEqual([thread.id, thread.kind, thread.unread], [own, 'STUDENT', 0]);
  await first.post(`/threads/${own}/messages`, { content: 'Em nộp giáo án ở đâu ạ?' });
  await first.post(`/threads/${own}/messages`, { content: 'Em cảm ơn thầy cô.' });
  // Two messages, one notice, until the thread is opened.
  assert.equal((await titles(lecturer)).filter((title) => title.startsWith('Tin nhắn mới')).length, 1);
  assert.equal((await titles(manager)).filter((title) => title.startsWith('Tin nhắn mới')).length, 0);

  const seen = (await lecturer.get(threads)).data[0];
  assert.deepEqual([seen.id, seen.unread, seen.lastMessage], [own, 2, 'Em cảm ơn thầy cô.']);
  const { data, canWrite } = await lecturer.get(`/threads/${own}`);
  assert.deepEqual([canWrite, data.map((m: any) => [m.authorRole, m.isMine])], [true, [['STUDENT', false], ['STUDENT', false]]]);
  await lecturer.post(`/threads/${own}/read`, { until: data[0].at });
  assert.equal((await lecturer.get(threads)).data[0].unread, 1);
  await lecturer.post(`/threads/${own}/read`, { until: data[1].at });
  assert.equal((await lecturer.get(threads)).data[0].unread, 0);
  await lecturer.post(`/threads/${own}/messages`, { content: 'Em nộp ở mục Minh chứng.' });
  assert.equal((await first.get(threads)).data[0].unread, 1);

  for (const outsider of [...outsiders, second]) {
    await outsider.refused(404, 'GET', `/threads/${own}`);
    await outsider.refused(404, 'POST', `/threads/${own}/messages`, { content: 'x' });
  }
  await first.refused(400, 'POST', `/threads/${own}/messages`, { content: '   ' });
  await leader.refused(403, 'GET', threads);
});

test('both supervisors and the office agree in the thread of the group, which students do not see', async () => {
  const threads = `/plans/${planId}/threads`;
  await mentor.post(`/threads/${groupId}/messages`, { content: 'Em Ánh dạy tốt, tôi đề nghị 9 điểm.' });
  assert.ok((await titles(manager)).includes('Tin nhắn mới từ Đỗ Văn Cơ Sở 1'));
  assert.equal((await lecturer.get(`${threads}?kind=GROUP`)).data[0].unread, 1);
  assert.equal((await manager.get(`${threads}?kind=GROUP`)).meta.total, 2);
  for (const person of [first, third, otherLecturer, otherMentor]) await person.refused(404, 'GET', `/threads/${groupId}`);
  assert.deepEqual((await first.get(threads)).data.map((row: any) => row.kind), ['STUDENT']);
});

test('a late file is taken and the lecturer is told, until the lecturer closes the item', async () => {
  const handIn = (person: Person) => `/enrollments/${enrollmentOf.get(person)}/requirements/${reportId}/submissions`;
  const upload = (name: string) => {
    const data = new FormData();
    data.append('files', pdf(name));
    return data;
  };
  const itemOf = async (person: Person) => (await person.get(`/enrollments/${enrollmentOf.get(person)}/submissions`)).data.find((row: any) => row.id === reportId);
  await first.post(handIn(first), upload('bao-cao.pdf'));
  assert.equal((await itemOf(first)).attempts[0].isLate, true);
  // The mentor reviews this item, and the lecturer still hears about it. Nobody from the other group does.
  for (const person of [mentor, lecturer]) {
    const [notice] = await inbox(person);
    assert.equal(notice.title, 'Có bài nộp trễ hạn');
    assert.match(notice.content, /^Nguyễn Thị Ánh nộp Báo cáo thu hoạch trễ hạn\. Hạn nộp là .+\d{4}\.$/);
  }
  for (const person of [otherLecturer, otherMentor]) assert.ok(!(await titles(person)).includes('Có bài nộp trễ hạn'));

  // Only the lecturer of the group may close an item.
  const url = `/groups/${groupId}/requirements/${reportId}`;
  for (const person of [manager, leader, mentor, first]) {
    await person.refused(403, 'POST', `${url}/close`);
    await person.refused(403, 'GET', `/plans/${planId}/submission-closures`);
  }
  await otherLecturer.refused(404, 'POST', `${url}/close`);
  await lecturer.refused(404, 'POST', `/groups/${groupId}/requirements/${planId}/close`);
  await lecturer.post(`${url}/close`);
  await lecturer.refused(409, 'POST', `${url}/close`, undefined, 'STATE_CHANGED');
  const rowOf = async () => (await lecturer.get(`/plans/${planId}/submission-closures`)).data.find((row: any) => row.requirementId === reportId);
  const row = await rowOf();
  assert.deepEqual([row.groupId, row.handedIn, row.students, row.closedBy], [groupId, 1, 2, 'TS. Phạm Minh Đức']);
  assert.ok(row.closedAt);
  assert.ok((await manager.get(`/plans/${planId}/submissions?requirementId=${reportId}`)).data.every((r: any) => r.isClosed === (r.groupName === 'Nhóm 01')));

  // The student who still owes the item is told and cannot hand it in. The other group is not affected.
  assert.equal((await inbox(second))[0].title, 'Đã đóng nhận: Báo cáo thu hoạch');
  assert.ok(!(await titles(first)).includes('Đã đóng nhận: Báo cáo thu hoạch'));
  const closed = await itemOf(second);
  assert.deepEqual([closed.canSubmit, closed.isClosed, closed.blockedReason], [false, true, 'Giảng viên đã đóng nhận bài']);
  assert.match(await second.refused(422, 'POST', handIn(second), upload('tre.pdf')), /đóng nhận Báo cáo thu hoạch/);
  await third.post(handIn(third), upload('nhom-khac.pdf'));
  // What was handed in stays, can still be confirmed, and cannot be sent back or taken back while nothing new is accepted.
  const { id } = (await itemOf(first)).attempts[0];
  await first.refused(422, 'POST', `/submissions/${id}/recall`);
  await mentor.refused(422, 'POST', `/submissions/${id}/request-revision`, { reason: 'Thiếu phần kết luận' });

  await lecturer.post(`${url}/reopen`);
  await lecturer.refused(409, 'POST', `${url}/reopen`, undefined, 'STATE_CHANGED');
  assert.equal((await rowOf()).closedAt, null);
  assert.equal((await inbox(second))[0].title, 'Mở lại nhận: Báo cáo thu hoạch');
  await second.post(handIn(second), upload('tre.pdf'));
  await mentor.post(`/submissions/${id}/request-revision`, { reason: 'Thiếu phần kết luận' });
  await lecturer.post(`${url}/close`);
  await first.refused(422, 'POST', handIn(first), upload('bo-sung.pdf'));
  await lecturer.post(`${url}/reopen`);
  await first.post(handIn(first), upload('bo-sung.pdf'));
});

test('a result is ready once both forms are in, and the comments of both sides stay readable', async () => {
  const id = enrollmentOf.get(first)!;
  const submit = async (person: Person, enrollmentId: string, share: number, comment: string) => {
    const { criteria } = await person.get(`/enrollments/${enrollmentId}/evaluation`);
    await person.post(`/enrollments/${enrollmentId}/evaluation/submit`, { scores: Object.fromEntries(criteria.map((k: any) => [k.id, k.maxScore * share])), comment });
  };
  await submit(mentor, id, 0.9, 'Tác phong tốt');
  await submit(lecturer, id, 0.8, 'Hồ sơ đầy đủ');
  assert.deepEqual((await lecturer.get(`/enrollments/${id}/evaluation`)).mentor, { status: 'SUBMITTED', score: 9, comment: 'Tác phong tốt' });
  await otherLecturer.refused(404, 'GET', `/enrollments/${id}/evaluation`);

  await submit(lecturer, enrollmentOf.get(second)!, 0.5, '');
  await submit(mentor, enrollmentOf.get(second)!, 0.6, '');
  const board = await lecturer.get(`/plans/${planId}/evaluations?status=READY`);
  assert.deepEqual([board.data.map((r: any) => r.overall.finalScore).sort(), board.counts.READY, board.criteria.length], [[5.6, 8.6], 2, 2]);
});

test('a supervisor reads the report of their own groups, and grades only once they are published', async () => {
  const report = (person: Person) => person.get(`/plans/${planId}/reports/summary`);
  const grades = (summary: any) => summary.grades.map((g: any) => g.count);
  assert.deepEqual(grades(await report(manager)), [1, 1, 0]);
  for (const person of [lecturer, mentor]) {
    const summary = await report(person);
    assert.deepEqual([summary.students, summary.schools, summary.groups, grades(summary)], [2, 1, 1, [0, 0, 0]]);
    assert.deepEqual((await person.get(`/plans/${planId}/reports/by-group`)).data.map((row: any) => row.name), ['Nhóm 01']);
    assert.equal((await person.get(`/plans/${planId}/reports/by-school`)).data.length, 1);
  }
  await manager.post(`/plans/${planId}/results/publish`);
  assert.deepEqual(grades(await report(lecturer)), [1, 1, 0]);
  assert.deepEqual(grades(await report(otherLecturer)), [0, 0, 0]);
  await first.refused(403, 'GET', `/plans/${planId}/reports/summary`);
  const file = await mentor.get(`/plans/${planId}/reports/export?format=pdf&part=group`);
  assert.equal(file.subarray(0, 5).toString(), '%PDF-');
});

test('the figures above a list follow the reader, not the search or the filters', async () => {
  const sum = (counts: Record<string, number>) => Object.values(counts).reduce((total, count) => total + count, 0);
  for (const [person, schoolCount, groupCount] of [[manager, 2, 2], [leader, 2, 2], [lecturer, 1, 1], [mentor, 1, 1], [first, 1, 1]] as const) {
    const plan = (await person.get('/plans')).data.find((row: any) => row.id === planId);
    assert.deepEqual([plan.schoolCount, plan.groupCount], [schoolCount, groupCount]);
  }
  const lists: [Person, string, string][] = [
    [manager, 'activities', `status=CANCELLED&groupId=${groupId}`], [lecturer, 'activities', 'status=CANCELLED'], [first, 'activities', 'status=CANCELLED'],
    [manager, 'journal', 'status=NEEDS_REVISION'], [first, 'journal', 'status=DRAFT'], [manager, 'submissions', `status=CONFIRMED&requirementId=${requirementId}`], [lecturer, 'submissions', 'mine=1'],
    [manager, 'feedbacks', 'authorKind=MENTOR'], [manager, 'enrollments', 'status=WITHDRAWN&groupId=none'], [lecturer, 'evaluations', 'status=DRAFT'],
    [manager, 'results', 'status=PUBLISHED'], [first, 'documents', 'category=GUIDE'],
  ];
  for (const [person, name, filter] of lists) {
    const all = await person.get(`/plans/${planId}/${name}`);
    assert.equal(sum(all.counts), all.meta.total, name);
    const none = await person.get(`/plans/${planId}/${name}?search=khong-co-dong-nao&${filter}`);
    assert.equal(none.meta.total, 0, name);
    assert.deepEqual(none.counts, all.counts, name);
  }
  // The third student belongs to the other lecturer.
  const [ofOffice, ofLecturer] = [(await manager.get(`/plans/${planId}/submissions`)).counts, (await lecturer.get(`/plans/${planId}/submissions`)).counts];
  assert.equal(sum(ofOffice) / 3, sum(ofLecturer) / 2);
});

test('the office compares cohorts, majors, faculties and schools over the plans it chooses', async () => {
  const read = (query: string) => leader.get(`/reports/compare?${query}`);
  const names = async (query: string) => (await read(query)).data.map((row: any) => row.name);
  assert.deepEqual(await names('by=cohort'), ['Chưa ghi khóa']);
  const majorId = await idOf(admin, '/majors', () => true);
  await admin.patch(`/majors/${majorId}`, { code: 'SPT', name: 'Sư phạm Toán', faculty: 'Khoa Toán', isActive: true });
  await admin.patch(`/classes/${classId}`, { code: 'T01', name: 'Toán K50', majorId, cohort: 'K50', isActive: true });

  const { plans, schools: schoolCount, total } = await read('by=cohort');
  assert.deepEqual([plans, schoolCount, await names('by=cohort'), await names('by=faculty')], [1, 2, ['K50'], ['Khoa Toán']]);
  // 8.6 and 5 x 40% + 6 x 60% = 5.6.
  assert.deepEqual([total.students, total.graded, total.completed, total.averageScore], [3, 2, 0, 7.1]);
  assert.deepEqual(total.grades, [{ label: 'Giỏi', count: 1 }, { label: 'Đạt', count: 1 }]);
  assert.deepEqual((await read('by=school')).data.map((row: any) => [row.name, row.students, row.graded]), [['Trường THPT Lê Lợi', 1, 0], ['Trường THPT Nguyễn Đức Cảnh', 2, 2]]);
  assert.equal((await read(`by=major&majorId=${majorId}&academicYearId=${academicYearId}`)).total.students, 3);
  assert.deepEqual(await names('semester=1'), []);
  await leader.refused(400, 'GET', '/reports/compare?by=ten');
  for (const person of [admin, lecturer, mentor, first]) await person.refused(403, 'GET', '/reports/compare');
  const file = await manager.get('/reports/compare/export?by=school&format=xlsx');
  assert.equal(file.subarray(0, 2).toString(), 'PK');
});

test('the office reads the scores of a whole cohort, with letter grades', async () => {
  const read = (query: object) => leader.get(`/reports/scores?${new URLSearchParams(query as Record<string, string>)}`);
  const board = await read({ cohort: 'K50' });
  // The same results as above: 8.6 is an A and 5.6 a C. The third student has no published result.
  assert.deepEqual([board.summary.students, board.summary.graded, board.summary.averageScore], [3, 2, 7.1]);
  assert.deepEqual(board.summary.letters.filter((row: any) => row.count), [{ label: 'A', count: 1 }, { label: 'C', count: 1 }]);
  assert.deepEqual(board.cohorts.map((row: any) => [row.cohort, row.students, row.averageScore]), [['K50', 3, 7.1]]);
  assert.deepEqual(board.data.map((row: any) => row.letter).sort(), ['A', 'C', null]);
  assert.equal(board.scale.length, 9);
  // A is 4 points and C is 2.
  assert.deepEqual([board.summary.averagePoint, board.data.map((row: any) => row.point).sort()], [3, [2, 4, null]]);

  const best = await read({ letter: 'A' });
  assert.deepEqual([best.meta.total, best.data[0].finalScore, best.summary.students], [1, 8.6, 3]);
  assert.equal((await read({ letter: 'NONE' })).meta.total, 1);
  assert.equal((await read({ letter: 'A+' })).meta.total, 0);
  assert.equal((await read({ search: 'sv001' })).data[0].studentCode, 'SV001');
  assert.deepEqual([(await read({ cohort: 'K49' })).meta.total, (await read({ semester: '1' })).cohorts], [0, []]);
  await leader.refused(400, 'GET', '/reports/scores?letter=Z');
  for (const person of [admin, lecturer, mentor, first]) await person.refused(403, 'GET', '/reports/scores');
  assert.equal((await manager.get('/reports/scores/export?cohort=K50')).subarray(0, 2).toString(), 'PK');
});

test('a closed plan keeps its journal, files and messages, but nothing can be added', async () => {
  await manager.post(`/enrollments/${enrollmentOf.get(third)}/withdraw`, { reason: 'Chuyển trường' });
  await manager.post(`/plans/${planId}/close`);
  await first.refused(422, 'POST', `/enrollments/${enrollmentOf.get(first)}/journal`, { weekStart: dayFromNow(-3), content: 'Muộn' }, 'PLAN_LOCKED');
  await first.refused(422, 'POST', `/threads/${enrollmentOf.get(first)}/messages`, { content: 'Muộn' }, 'PLAN_LOCKED');
  await lecturer.refused(422, 'POST', `/plans/${planId}/documents`, form({ category: 'GUIDE', title: 'Muộn', groupId }, pdf('a.pdf')), 'PLAN_LOCKED');
  assert.equal((await first.get(`/threads/${enrollmentOf.get(first)}`)).canWrite, false);
  assert.equal((await first.get(`/plans/${planId}/journal`)).meta.total, 1);
  assert.equal((await first.get(`/plans/${planId}/documents`)).meta.total, 2);
  assert.equal(await db.message.count(), 4);
});
