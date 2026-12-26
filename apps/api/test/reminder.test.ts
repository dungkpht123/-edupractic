// Reminders for activities and deadlines, written into the real mailbox.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hoursFromNow, startServer } from './server.ts';
import { createDraft, createPeople, idOf } from './world.ts';

const server = await startServer('reminder');
const { admin, db } = server;
const { academicYearId, schools, lecturers, mentors, students, manager, leader } = await createPeople(server);
const lecturer = lecturers[0]!.client;
const mentor = mentors[0]!.client;
const student = students[0]!.client;
const other = students[2]!.client;
const titles = async (person: typeof admin) => (await person.get('/notifications/inbox?pageSize=100')).data.map((row: { title: string }) => row.title);
const pdf = () => new File(['%PDF-1.4\nminh chung'], 'minh-chung.pdf', { type: 'application/pdf' });

const planId = await createDraft(manager, academicYearId, 'KH-RM');
await manager.post(`/plans/${planId}/host-schools`, { hostSchoolId: schools[0], quota: 5 });
await manager.post(`/plans/${planId}/enrollments`, { studentIds: students.map((row) => row.id) });
await manager.post(`/plans/${planId}/requirements`, { title: 'Phiếu sắp hạn', dueAt: hoursFromNow(3), isMandatory: true, reviewerKind: 'LECTURER' });
await manager.post(`/plans/${planId}/requirements`, { title: 'Phiếu quá hạn', dueAt: hoursFromNow(-5), isMandatory: false, reviewerKind: 'LECTURER' });
await manager.post(`/plans/${planId}/submit`);
await leader.post(`/plans/${planId}/approve`);
for (const row of (await manager.get(`/plans/${planId}/enrollments`)).data) await manager.post(`/enrollments/${row.id}/confirm`);
await manager.post(`/plans/${planId}/host-schools/${schools[0]}/confirm`);
await manager.post(`/plans/${planId}/delegations`, { code: 'ĐKRM', hostSchoolId: schools[0] });
const delegationId = await idOf(manager, `/plans/${planId}/delegations`, () => true);
const groupId = (await manager.post(`/delegations/${delegationId}/groups`, { name: 'Nhóm nhắc', lecturerId: lecturers[0]!.id, mentorId: mentors[0]!.id })).id;
const enrollments = (await manager.get(`/plans/${planId}/enrollments`)).data as { id: string; studentId: string }[];
await manager.post(`/groups/${groupId}/members`, { enrollmentIds: enrollments.filter((row) => row.studentId !== students[2]!.id).map((row) => row.id) });
await manager.post(`/plans/${planId}/publish`);

await lecturer.post(`/plans/${planId}/activities`, {
  title: 'Dự giờ sắp tới', startAt: hoursFromNow(2), endAt: hoursFromNow(4), groupIds: [groupId],
});
await lecturer.post(`/plans/${planId}/activities`, {
  title: 'Buổi đã qua', startAt: hoursFromNow(-30), endAt: hoursFromNow(-28), groupIds: [groupId],
});
const soonId = await idOf(manager, `/plans/${planId}/requirements`, (row) => row.title === 'Phiếu sắp hạn');
const enrollmentId = enrollments.find((row) => row.studentId === students[0]!.id)!.id;

test('a reminder reaches the mailbox once, and a second scan does not send it again', async () => {
  const { sendDueReminders } = await import('../dist/modules/notifications/reminders.service.js') as typeof import('../src/modules/notifications/reminders.service.ts');
  await sendDueReminders(db);

  const studentMail = await titles(student);
  assert.ok(studentMail.includes('Hoạt động sắp diễn ra: Dự giờ sắp tới'));
  assert.ok(studentMail.includes('Sắp đến hạn nộp: Phiếu sắp hạn'));
  assert.ok(studentMail.includes('Đã quá hạn nộp: Phiếu quá hạn'));
  assert.equal(studentMail.includes('Hoạt động đã kết thúc: Buổi đã qua'), false);

  const lecturerMail = await titles(lecturer);
  assert.ok(lecturerMail.includes('Hoạt động sắp diễn ra: Dự giờ sắp tới'));
  assert.ok(lecturerMail.includes('Hoạt động đã kết thúc: Buổi đã qua'));
  assert.equal(lecturerMail.includes('Đã quá hạn nộp: Phiếu quá hạn'), false);
  const overdue = (await lecturer.get('/notifications/inbox?pageSize=100')).data.find((row: { title: string }) => row.title === 'Hoạt động đã kết thúc: Buổi đã qua');
  const past = (await lecturer.get(`/plans/${planId}/activities?search=${encodeURIComponent('Buổi đã qua')}`)).data[0];
  assert.equal(overdue.page, 'schedule');
  assert.equal(overdue.query.activity, past.id);
  const due = (await student.get('/notifications/inbox?pageSize=100')).data.find((row: { title: string }) => row.title === 'Đã quá hạn nộp: Phiếu quá hạn');
  assert.equal(due.page, 'tracking');

  assert.ok((await titles(mentor)).includes('Hoạt động đã kết thúc: Buổi đã qua'));
  assert.equal((await titles(other)).includes('Hoạt động sắp diễn ra: Dự giờ sắp tới'), false);

  const before = (await student.get('/notifications/inbox?pageSize=100')).meta.total;
  await sendDueReminders(db);
  assert.equal((await student.get('/notifications/inbox?pageSize=100')).meta.total, before);

  const form = new FormData();
  form.append('files', pdf());
  await student.post(`/enrollments/${enrollmentId}/requirements/${soonId}/submissions`, form);
  await sendDueReminders(db);
  assert.equal((await titles(student)).filter((title) => title === 'Sắp đến hạn nộp: Phiếu sắp hạn').length, 1);
});
