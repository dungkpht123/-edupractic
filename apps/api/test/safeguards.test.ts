// Two screens at work on the same record, and dates that move after something was recorded.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hoursFromNow, startServer } from './server.ts';
import { createDraft, createPeople, idOf } from './world.ts';

const server = await startServer('safeguards');
const { academicYearId, schools, lecturers, mentors, students, manager, leader } = await createPeople(server);
const [lecturer, mentor] = [lecturers[0]!.client, mentors[0]!.client];
const [first, second] = [students[0]!.client, students[1]!.client];

/** A published plan with all three students in one group. */
async function publishPlan(code: string) {
  const id = await createDraft(manager, academicYearId, code);
  await manager.post(`/plans/${id}/host-schools`, { hostSchoolId: schools[0], quota: 5 });
  await manager.post(`/plans/${id}/enrollments`, { studentIds: students.map((row) => row.id) });
  await manager.post(`/plans/${id}/submit`);
  await leader.post(`/plans/${id}/approve`);
  const rows = (await manager.get(`/plans/${id}/enrollments`)).data as { id: string; studentId: string }[];
  const enrollments = students.map((student) => rows.find((row) => row.studentId === student.id)!.id);
  for (const enrollment of enrollments) await manager.post(`/enrollments/${enrollment}/confirm`);
  await manager.post(`/plans/${id}/host-schools/${schools[0]}/confirm`);
  await manager.post(`/plans/${id}/delegations`, { code: 'D1', hostSchoolId: schools[0] });
  const delegationId = await idOf(manager, `/plans/${id}/delegations`, () => true);
  const { id: groupId } = await manager.post(`/delegations/${delegationId}/groups`, { name: `Nhóm ${code}`, lecturerId: lecturers[0]!.id, mentorId: mentors[0]!.id });
  await manager.post(`/groups/${groupId}/members`, { enrollmentIds: enrollments });
  await manager.post(`/plans/${id}/publish`);
  return { id, groupId: groupId as string, enrollments };
}
const plan = await publishPlan('AT-A');
const other = await publishPlan('AT-B');
const [one, two, three] = plan.enrollments as [string, string, string];

async function addActivity(title: string, from: number, to: number) {
  await lecturer.post(`/plans/${plan.id}/activities`, { title, startAt: hoursFromNow(from), endAt: hoursFromNow(to), groupIds: [plan.groupId] });
  return idOf(lecturer, `/plans/${plan.id}/activities`, (row) => row.title === title);
}
const give = (title: string, hours: number) => {
  const form = new FormData();
  form.append('title', title);
  form.append('dueAt', hoursFromNow(hours));
  return form;
};
const marksOf = async (id: string) => (await lecturer.get(`/activities/${id}/attendances`)).data as { enrollmentId: string; status: string | null; note: string | null; recordedAt: string | null }[];

test('scores typed over an old copy of the form are refused, and nothing is lost', async () => {
  const url = `/enrollments/${one}/evaluation`;
  const old = await lecturer.get(url);
  assert.deepEqual([old.version, old.planId], [null, plan.id]);
  const scores = (values: number[]) => Object.fromEntries(old.criteria.map((row: any, i: number) => [row.id, values[i]]));
  const { version } = await lecturer.put(url, { scores: scores([8, 16]), version: old.version });
  const next = await lecturer.put(url, { scores: scores([10, 20]), version });
  for (const seen of [old.version, version]) {
    await lecturer.refused(409, 'PUT', url, { scores: scores([8, 16]), comment: 'Tốt', version: seen }, 'STATE_CHANGED');
    await lecturer.refused(409, 'POST', `${url}/submit`, { scores: scores([8, 16]), version: seen }, 'STATE_CHANGED');
  }
  const form = await lecturer.get(url);
  assert.deepEqual([form.criteria.map((row: any) => row.score), form.comment, form.version], [[10, 20], null, next.version]);
  const row = (await lecturer.get(`/plans/${plan.id}/evaluations`)).data.find((r: any) => r.enrollmentId === one);
  assert.equal(row.version, next.version);
  await lecturer.put(url, { scores: scores([10, 20]), comment: 'Tốt', version: next.version });
});

test('a mark that someone else has written since is not overwritten', async () => {
  const id = await addActivity('Dự giờ', -2, -1);
  await lecturer.put(`/activities/${id}/attendances`, { items: [one, two].map((enrollmentId) => ({ enrollmentId, status: 'PRESENT', seenAt: null })) });
  const seen = await marksOf(id);
  const seenAt = (enrollmentId: string) => seen.find((row) => row.enrollmentId === enrollmentId)!.recordedAt;
  await mentor.put(`/activities/${id}/attendances`, { items: [{ enrollmentId: one, status: 'ABSENT', note: 'Không báo', seenAt: seenAt(one) }] });

  const excused = { enrollmentId: two, status: 'EXCUSED', seenAt: seenAt(two) };
  assert.match(await lecturer.refused(409, 'PUT', `/activities/${id}/attendances`, { items: [excused, { enrollmentId: one, status: 'PRESENT', seenAt: seenAt(one) }] }, 'STATE_CHANGED'), /Nguyễn Thị Ánh/);
  assert.equal((await marksOf(id)).find((row) => row.enrollmentId === two)!.status, 'PRESENT');
  await lecturer.refused(409, 'PUT', `/activities/${id}/attendances`, { items: [{ enrollmentId: one, status: 'PRESENT', seenAt: null }] }, 'STATE_CHANGED');
  await lecturer.put(`/activities/${id}/attendances`, { items: [excused] });
  const after = new Map((await marksOf(id)).map((row) => [row.enrollmentId, [row.status, row.note]]));
  assert.deepEqual([after.get(one), after.get(two), after.get(three)], [['ABSENT', 'Không báo'], ['EXCUSED', null], [null, null]]);
});

test('a session with attendance or a check-in does not move to another day', async () => {
  const later = { startAt: hoursFromNow(72), endAt: hoursFromNow(73), reason: 'Đổi lịch' };
  const marked = await addActivity('Đã điểm danh', -2, 1);
  await lecturer.put(`/activities/${marked}/attendances`, { items: [{ enrollmentId: one, status: 'PRESENT' }] });
  const checkedIn = await addActivity('Đã tự báo', -0.1, 1);
  await first.post(`/activities/${checkedIn}/check-in`);
  for (const [id, title] of [[marked, 'Đã điểm danh'], [checkedIn, 'Đã tự báo']]) {
    assert.match(await lecturer.refused(422, 'PATCH', `/activities/${id}`, { title, ...later }), /tạo buổi mới/);
    const { startAt, endAt } = await lecturer.get(`/activities/${id}`);
    await lecturer.patch(`/activities/${id}`, { title, description: 'Mang theo giáo án', startAt, endAt });
  }
  const empty = await addActivity('Chưa có ai', -2, 1);
  await lecturer.patch(`/activities/${empty}`, { title: 'Chưa có ai', ...later });
});

test('a session does not move past the due date of its homework', async () => {
  const id = await addActivity('Có bài tập', 1, 2);
  const { id: homeworkId } = await lecturer.post(`/activities/${id}/homework`, give('Phiếu quan sát', 5));
  await lecturer.post(`/activities/${id}/homework`, give('Bài thu hoạch', 200));
  const move = { title: 'Có bài tập', startAt: hoursFromNow(50), endAt: hoursFromNow(51), reason: 'Đổi lịch' };
  const message = await lecturer.refused(422, 'PATCH', `/activities/${id}`, move);
  assert.match(message, /Phiếu quan sát/);
  assert.doesNotMatch(message, /Bài thu hoạch/);
  await lecturer.patch(`/homework/${homeworkId}`, give('Phiếu quan sát', 60));
  await lecturer.patch(`/activities/${id}`, move);
});

test('the office sees what mandatory evidence is missing before it publishes', async () => {
  const read = async () => (await manager.get(`/plans/${plan.id}/results`)).data.find((row: any) => row.enrollmentId === two);
  assert.deepEqual([(await read()).evidence, (await read()).missingEvidence], ['MISSING', ['Nhật ký kiến tập']]);
  const requirement = (await second.get(`/plans/${plan.id}/requirements`)).data[0];
  const form = new FormData();
  form.append('files', new File(['%PDF-1.4\n'], 'nhat-ky.pdf', { type: 'application/pdf' }));
  await second.post(`/enrollments/${two}/requirements/${requirement.id}/submissions`, form);
  assert.equal((await read()).evidence, 'WAITING');
  const { data } = await second.get(`/enrollments/${two}/submissions`);
  await lecturer.post(`/submissions/${data[0].attempts[0].id}/confirm`, {});
  assert.deepEqual([(await read()).evidence, (await read()).missingEvidence], ['COMPLETE', []]);
});

test('an item and a thread name their plan, so a link opens the right one', async () => {
  const [item] = (await first.get(`/plans/${other.id}/requirements`)).data;
  assert.deepEqual(await first.get(`/requirements/${item.id}`), { id: item.id, planId: other.id });
  await lecturers[1]!.client.refused(404, 'GET', `/requirements/${item.id}`);
  for (const { id, enrollments, groupId } of [plan, other]) {
    for (const thread of [enrollments[0], groupId]) assert.equal((await lecturer.get(`/threads/${thread}`)).planId, id);
  }
});

test('work handed in stays with the group that got it when the student moves', async () => {
  await lecturer.post(`/plans/${other.id}/activities`, { title: 'Buổi chung', startAt: hoursFromNow(-2), endAt: hoursFromNow(-1), groupIds: [other.groupId] });
  const activityId = await idOf(lecturer, `/plans/${other.id}/activities`, (row) => row.title === 'Buổi chung');
  const url = `/activities/${activityId}/homework`;
  const { id } = await lecturer.post(url, give('Bài nhóm cũ', 30));
  const { id: revised } = await lecturer.post(url, give('Bài cần sửa', 30));
  const handIn = async (person: typeof first, homework: string) => {
    const form = new FormData();
    form.append('files', new File(['%PDF-1.4\n'], 'bai-lam.pdf', { type: 'application/pdf' }));
    await person.post(`/homework/${homework}/submissions`, form);
  };
  const rowOf = async (homework: string, code: string) => (await lecturer.get(`/homework/${homework}/submissions`)).data.find((row: any) => row.studentCode === code);
  const counts = async (homework: string) => {
    const row = (await lecturer.get(url)).data.find((one: any) => one.id === homework);
    return [row.handedIn, row.waiting, row.students, row.hasSubmissions];
  };
  const statsOf = async (person: typeof lecturer, code: string) => {
    const row = (await person.get('/reports/homework')).data.find((one: any) => one.studentCode === code);
    return row && [row.given, row.handedIn, row.missing, row.pending];
  };
  for (const [person, homework] of [[first, id], [second, id], [first, revised]] as const) await handIn(person, homework);
  const [code, code2] = ['SV001', 'SV002'];
  await lecturer.post(`/homework-submissions/${(await rowOf(revised, code)).attempts[0].id}/request-revision`, { reason: 'Thiếu phần kết luận' });
  assert.deepEqual([await counts(id), await counts(revised)], [[2, 2, 3, true], [0, 0, 3, true]]);
  const [given, handedIn, missing, pending] = await statsOf(lecturer, code);

  const delegationId = await idOf(manager, `/plans/${other.id}/delegations`, () => true);
  const { id: newGroup } = await manager.post(`/delegations/${delegationId}/groups`, { name: 'Nhóm tăng cường', lecturerId: lecturers[1]!.id, mentorId: mentors[0]!.id });
  await manager.post(`/groups/${newGroup}/members`, { enrollmentIds: other.enrollments.slice(0, 2), reason: 'Cân đối nhóm' });

  // Work in hand is still listed, counted once and reviewed by the old group. What was not handed in is no longer owed.
  assert.deepEqual([await counts(id), await counts(revised)], [[2, 2, 3, true], [0, 0, 1, true]]);
  assert.equal((await lecturer.get(`/activities/${activityId}`)).homework.open, 2);
  assert.deepEqual(await statsOf(lecturer, code), [given - 1, handedIn, missing, pending - 1]);
  assert.deepEqual(await statsOf(lecturers[1]!.client, code), [0, 0, 0, 0]);
  const [mine, theirs] = [await rowOf(id, code), await rowOf(id, code2)];
  assert.deepEqual([mine.hasLeft, mine.canReview, mine.status], [true, true, 'SUBMITTED']);
  assert.equal(await rowOf(revised, code), undefined);
  const file = `/homework-files/${mine.attempts[0].files[0].id}/download`;
  assert.equal((await lecturer.call('GET', file)).status, 200);
  await lecturers[1]!.client.refused(404, 'GET', file);
  await second.refused(404, 'GET', file);
  const step = `/homework-submissions/${mine.attempts[0].id}`;
  await lecturers[1]!.client.refused(404, 'POST', `${step}/confirm`, {});
  assert.match(await lecturer.refused(422, 'POST', `${step}/request-revision`, { reason: 'Sửa lại' }), /chuyển nhóm/);
  await lecturer.post(`${step}/confirm`, { comment: 'Tốt' });
  assert.deepEqual([(await rowOf(id, code)).status, await counts(id)], ['CONFIRMED', [2, 1, 3, true]]);

  // Back in the old group everything is as before, and nobody is listed twice.
  await manager.post(`/groups/${other.groupId}/members`, { enrollmentIds: other.enrollments.slice(0, 2), reason: 'Chuyển lại' });
  assert.deepEqual(await statsOf(lecturer, code), [given, handedIn, missing, pending]);
  assert.deepEqual([(await rowOf(id, code2)).hasLeft, (await rowOf(revised, code)).status, theirs.hasLeft], [false, 'NEEDS_REVISION', true]);
  assert.equal((await lecturer.get(`/homework/${id}/submissions`)).data.length, 3);
});

test('a refused role leaves the rest of the account as it was', async () => {
  const find = async () => (await manager.get('/users?search=lanhdao')).data.find((row: any) => row.username === 'lanhdao');
  const before = await find();
  const details = { fullName: 'Tên Đã Đổi', email: 'vanphong@example.org', phone: null };
  await manager.refused(422, 'PATCH', `/users/${before.id}`, { ...details, roles: ['LEADER', 'STUDENT'] });
  await manager.refused(422, 'PATCH', `/users/${before.id}`, { ...details, roles: ['LEADER', 'LECTURER'] });
  await manager.refused(422, 'PATCH', `/users/${before.id}`, { ...details, roles: [] });
  assert.deepEqual(await find(), before);
  await manager.patch(`/users/${before.id}`, { ...details, roles: ['LEADER', 'MANAGER'] });
  const after = await find();
  assert.deepEqual([after.fullName, after.email, [...after.roles].sort()], ['Tên Đã Đổi', 'vanphong@example.org', ['LEADER', 'MANAGER']]);
  await manager.patch(`/users/${before.id}`, { ...details, fullName: before.fullName, roles: before.roles });
  await manager.patch(`/users/${before.id}`, { ...details, fullName: 'Chỉ đổi tên' });
  assert.deepEqual([(await find()).fullName, (await find()).roles], ['Chỉ đổi tên', before.roles]);
});
