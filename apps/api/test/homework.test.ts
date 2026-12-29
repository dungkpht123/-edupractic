// Homework after a session: given by one supervisor, handed in by link or file, reviewed by the side that gave it.
import assert from 'node:assert/strict';
import { readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { hoursFromNow, startServer } from './server.ts';
import { createDraft, createPeople, idOf } from './world.ts';

const server = await startServer('homework');
const { admin, db } = server;
const { academicYearId, schools, lecturers, mentors, students, manager, leader } = await createPeople(server);
type Person = typeof admin;
const [lecturer, otherLecturer] = lecturers.map((row) => row.client) as [Person, Person];
const [mentor, otherMentor] = mentors.map((row) => row.client) as [Person, Person];
const [first, second, third] = students.map((row) => row.client) as [Person, Person, Person];
const inbox = async (person: Person): Promise<any[]> => (await person.get('/notifications/inbox?pageSize=200')).data;
const titles = async (person: Person) => (await inbox(person)).map((row) => row.title as string);
const form = (fields: Record<string, string>, files: Record<string, File[]> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  for (const [key, list] of Object.entries(files)) for (const file of list) data.append(key, file);
  return data;
};
const pdf = (name: string) => new File([`%PDF-1.4\n${name}`], name, { type: 'application/pdf' });
const LINK = 'https://drive.google.com/file/d/abc/view';

const planId = await createDraft(manager, academicYearId, 'KH-BT');
for (const hostSchoolId of schools) await manager.post(`/plans/${planId}/host-schools`, { hostSchoolId, quota: 5 });
await manager.post(`/plans/${planId}/enrollments`, { studentIds: students.map((row) => row.id) });
await manager.post(`/plans/${planId}/submit`);
await leader.post(`/plans/${planId}/approve`);
const enrollments = (await manager.get(`/plans/${planId}/enrollments`)).data as { id: string; studentId: string }[];
for (const row of enrollments) await manager.post(`/enrollments/${row.id}/confirm`);
// The first two students are in the first group, the third one is in a group of the other school.
const groups: string[] = [];
for (const [index, hostSchoolId] of schools.entries()) {
  await manager.post(`/plans/${planId}/host-schools/${hostSchoolId}/confirm`);
  await manager.post(`/plans/${planId}/delegations`, { code: `BT${index}`, hostSchoolId });
  const delegationId = await idOf(manager, `/plans/${planId}/delegations`, (row) => row.code === `BT${index}`);
  groups.push((await manager.post(`/delegations/${delegationId}/groups`, { name: `Nhóm ${index + 1}`, lecturerId: lecturers[index]!.id, mentorId: mentors[index]!.id })).id);
}
const enrollmentOf = (index: number) => enrollments.find((row) => row.studentId === students[index]!.id)!.id;
await manager.post(`/groups/${groups[0]}/members`, { enrollmentIds: [enrollmentOf(0), enrollmentOf(1)] });
await manager.post(`/groups/${groups[1]}/members`, { enrollmentIds: [enrollmentOf(2)] });
await manager.post(`/plans/${planId}/activities`, { title: 'Dự giờ Toán 10', startAt: hoursFromNow(-3), endAt: hoursFromNow(-1), groupIds: [groups[0]] });
const activityId = await idOf(manager, `/plans/${planId}/activities`, () => true);
const url = `/activities/${activityId}/homework`;
const work = { title: 'Phiếu quan sát', instructions: 'Ghi ba tình huống', dueAt: hoursFromNow(5) };
const read = async (person: Person) => (await person.get(url)).data[0];
let homeworkId: string;

test('only the supervisors of the group give homework, and only in a published plan', async () => {
  await manager.refused(403, 'POST', url, form(work));
  await manager.post(`/plans/${planId}/publish`);
  for (const person of [otherLecturer, otherMentor]) await person.refused(404, 'POST', url, form(work));
  for (const person of [manager, leader, first]) await person.refused(403, 'POST', url, form(work));
  await mentor.refused(400, 'POST', url, form({ ...work, title: ' ' }));
  await mentor.refused(400, 'POST', url, form({ ...work, linkUrl: 'javascript:alert(1)' }));
  await mentor.refused(422, 'POST', url, form({ ...work, dueAt: hoursFromNow(-1) }));
  await mentor.refused(422, 'POST', url, form(work, { file: [new File(['MZ'], 'x.pdf')] }));

  homeworkId = (await mentor.post(url, form({ ...work, linkUrl: LINK }, { file: [pdf('Mẫu phiếu.pdf')] }))).id;
  const row = await read(mentor);
  assert.deepEqual([row.givenBy, row.linkUrl, row.file.originalName, row.handedIn, row.students, row.canManage, row.mine], ['MENTOR', LINK, 'Mẫu phiếu.pdf', 0, 2, true, null]);
  assert.equal((await read(lecturer)).canManage, false);
  for (const person of [first, second, lecturer]) assert.ok((await titles(person)).includes('Bài tập mới: Phiếu quan sát'));
  assert.equal((await titles(third)).includes('Bài tập mới: Phiếu quan sát'), false);
  const notice = (await inbox(first)).find((one) => one.title === 'Bài tập mới: Phiếu quan sát');
  assert.deepEqual([notice.page, notice.query], ['schedule', { activity: activityId, open: 'homework' }]);
  assert.equal(String((await first.call('GET', `/homework/${homeworkId}/file`)).body), '%PDF-1.4\nMẫu phiếu.pdf');
  for (const person of [third, otherMentor]) {
    await person.refused(404, 'GET', url);
    await person.refused(404, 'GET', `/homework/${homeworkId}/file`);
  }
});

test('a student hands in a link or files, one attempt at a time', async () => {
  const path_ = `/homework/${homeworkId}/submissions`;
  assert.equal(await first.refused(422, 'POST', path_, form({ note: 'x' })), 'Vui lòng dán link hoặc chọn ít nhất một tệp.');
  await first.refused(400, 'POST', path_, form({ linkUrl: 'drive.google.com/abc' }));
  await first.refused(422, 'POST', path_, form({}, { files: Array.from({ length: 6 }, (_, i) => pdf(`${i}.pdf`)) }));
  await third.refused(404, 'POST', path_, form({ linkUrl: LINK }));
  await mentor.refused(403, 'POST', path_, form({ linkUrl: LINK }));

  const count = async (person: Person) => (await person.get(`/activities/${activityId}`)).homework;
  assert.deepEqual([await count(first), await count(mentor), await count(lecturer)], [{ total: 1, open: 1 }, { total: 1, open: 0 }, { total: 1, open: 0 }]);
  // Two clicks at the same moment leave one attempt.
  const answers = await Promise.all([first.call('POST', path_, form({ linkUrl: LINK })), first.call('POST', path_, form({ linkUrl: LINK }))]);
  assert.deepEqual(answers.map((one) => one.status).sort(), [204, 409]);
  assert.deepEqual([await count(first), await count(mentor), await count(lecturer)], [{ total: 1, open: 0 }, { total: 1, open: 1 }, { total: 1, open: 0 }]);
  assert.ok((await titles(mentor)).includes('Có bài tập chờ duyệt'));
  assert.equal((await titles(lecturer)).includes('Có bài tập chờ duyệt'), false);

  const attempt = (await read(first)).mine.attempts[0];
  await second.refused(404, 'POST', `/homework-submissions/${attempt.id}/recall`);
  await first.post(`/homework-submissions/${attempt.id}/recall`);
  assert.equal((await read(first)).mine.status, 'NOT_SUBMITTED');
  await first.post(path_, form({ note: 'Bản đủ' }, { files: [pdf('Bài làm.pdf')] }));
  const { mine } = await read(first);
  assert.deepEqual([mine.status, mine.attempts.length, mine.attempts[0].isLate, mine.attempts[0].files[0].originalName], ['SUBMITTED', 2, false, 'Bài làm.pdf']);
  assert.deepEqual((await read(second)).mine, { status: 'NOT_SUBMITTED', blockedReason: null, attempts: [] });
  const file = `/homework-files/${mine.attempts[0].files[0].id}/download`;
  for (const person of [first, mentor, lecturer, manager]) assert.equal((await person.call('GET', file)).status, 200);
  for (const person of [second, third, otherMentor]) await person.refused(404, 'GET', file);
});

test('the side that gave the homework reviews it, and a revision needs a reason', async () => {
  const list = `/homework/${homeworkId}/submissions`;
  await first.refused(403, 'GET', list);
  await otherLecturer.refused(404, 'GET', list);
  const [row, idle] = (await mentor.get(list)).data;
  assert.deepEqual([row.studentCode, row.canReview, idle.status, idle.canReview], ['SV001', true, 'NOT_SUBMITTED', false]);
  assert.equal((await lecturer.get(list)).data[0].canReview, false);
  const step = `/homework-submissions/${row.attempts[0].id}`;
  await lecturer.refused(403, 'POST', `${step}/confirm`, {});
  await otherMentor.refused(404, 'POST', `${step}/confirm`, {});
  await mentor.refused(400, 'POST', `${step}/request-revision`, {}, 'REASON_REQUIRED');
  await mentor.post(`${step}/request-revision`, { reason: 'Thiếu một tình huống' });
  await mentor.refused(409, 'POST', `${step}/confirm`, {}, 'STATE_CHANGED');
  assert.ok((await titles(first)).includes('Bài tập cần sửa: Phiếu quan sát'));

  await first.post(list, form({ linkUrl: LINK }));
  const again = (await mentor.get(list)).data[0];
  assert.deepEqual(again.attempts.map((one: any) => [one.attemptNo, one.status]), [[3, 'SUBMITTED'], [2, 'NEEDS_REVISION'], [1, 'RECALLED']]);
  await mentor.post(`/homework-submissions/${again.attempts[0].id}/confirm`, { comment: 'Tốt' });
  assert.ok((await titles(first)).includes('Bài tập đã đạt: Phiếu quan sát'));
  assert.equal((await read(first)).mine.blockedReason, 'Bài đã đạt');
  await first.refused(409, 'POST', list, form({ linkUrl: LINK }), 'STATE_CHANGED');
});

test('changing and deleting belong to the same side, and handed-in work stays', async () => {
  const one = `/homework/${homeworkId}`;
  await lecturer.refused(403, 'PATCH', one, form(work));
  await lecturer.refused(403, 'DELETE', one);
  await mentor.refused(422, 'DELETE', one);
  await mentor.patch(one, form({ ...work, title: 'Phiếu dự giờ' }));
  assert.equal((await titles(first)).includes('Đổi hạn nộp: Phiếu dự giờ'), false);
  await mentor.patch(one, form({ ...work, title: 'Phiếu dự giờ', dueAt: hoursFromNow(30) }));
  assert.ok((await titles(first)).includes('Đổi hạn nộp: Phiếu dự giờ'));
  assert.equal((await read(first)).file.originalName, 'Mẫu phiếu.pdf');

  const { id } = await lecturer.post(url, form({ ...work, title: 'Giao nhầm' }));
  await lecturer.delete(`/homework/${id}`);
  assert.equal((await lecturer.get(url)).data.length, 1);
});

test('late work is taken and marked, and only students who still owe it are reminded', async () => {
  const { sendDueReminders } = await import('../dist/modules/notifications/reminders.service.js') as typeof import('../src/modules/notifications/reminders.service.ts');
  const { id } = await mentor.post(url, form({ ...work, title: 'Bài gấp' }));
  await sendDueReminders(db);
  assert.ok((await titles(first)).includes('Sắp đến hạn nộp: Bài gấp'));
  await first.post(`/homework/${id}/submissions`, form({ linkUrl: LINK }));
  // The API refuses a due date in the past, so time is moved in the database.
  await db.homework.update({ where: { id }, data: { dueAt: new Date(Date.now() - 60_000) } });
  await sendDueReminders(db);
  await sendDueReminders(db);
  assert.equal((await titles(second)).filter((title) => title === 'Đã quá hạn nộp: Bài gấp').length, 1);
  assert.equal((await titles(first)).includes('Đã quá hạn nộp: Bài gấp'), false);
  await second.post(`/homework/${id}/submissions`, form({ linkUrl: LINK }));
  const row = (await second.get(url)).data.find((one: any) => one.id === id);
  assert.equal(row.mine.attempts[0].isLate, true);
  assert.ok((await inbox(mentor)).some((one) => one.content.includes('trễ hạn')));
});

test('only the lecturer sees who handed in everything over the year', async () => {
  const stats = '/reports/homework';
  for (const person of [mentor, manager, leader, first, admin]) await person.refused(403, 'GET', stats);
  // Phiếu dự giờ is not due yet, and Bài gấp came late from the second student.
  const board = await lecturer.get(stats);
  assert.deepEqual(board.data.map((row: any) => [row.studentCode, row.given, row.handedIn, row.late, row.missing, row.state]), [['SV001', 2, 2, 1, 0, 'COMPLETE'], ['SV002', 2, 1, 1, 0, 'PENDING']]);
  assert.deepEqual([board.counts, board.years.length], [{ COMPLETE: 1, PENDING: 1 }, 1]);
  await db.homework.update({ where: { id: homeworkId }, data: { dueAt: new Date(Date.now() - 60_000) } });
  const [row] = (await lecturer.get(`${stats}?state=MISSING`)).data;
  assert.deepEqual([row.studentCode, row.missing, row.missingTitles, row.state], ['SV002', 1, ['Phiếu dự giờ'], 'MISSING']);
  const other = await otherLecturer.get(stats);
  assert.deepEqual(other.data.map((one: any) => [one.studentCode, one.state]), [['SV003', 'NONE']]);
});

test('a file that the server lost is explained, and the rest still works', async () => {
  const storage = process.env.STORAGE_DIR!;
  for (const name of readdirSync(storage)) rmSync(path.join(storage, name), { recursive: true });
  const message = await first.refused(404, 'GET', `/homework/${homeworkId}/file`, undefined, 'FILE_GONE');
  assert.match(message, /không còn trên máy chủ/);
  const kept = (await first.get(url)).data.find((one: any) => one.id === homeworkId);
  assert.equal(kept.mine.attempts[1].files[0].originalName, 'Bài làm.pdf');
});

test('a cancelled session takes no homework', async () => {
  await mentor.post(`/activities/${activityId}/cancel`, { reason: 'Trường nghỉ' });
  await mentor.refused(422, 'POST', url, form(work));
});
