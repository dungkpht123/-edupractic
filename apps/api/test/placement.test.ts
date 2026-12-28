// One placement from the first draft to the closed plan, through the HTTP API.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayFromNow, hoursFromNow, startServer } from './server.ts';
import { createDraft, createPeople, evaluationConfig, idOf } from './world.ts';

const server = await startServer('placement');
const { admin, db } = server;
const { academicYearId, classId, schools, lecturers, mentors, students, manager, leader } = await createPeople(server);
const [lecturer, otherLecturer] = lecturers.map((row) => row.client) as [typeof admin, typeof admin];
const [mentor, otherMentor] = mentors.map((row) => row.client) as [typeof admin, typeof admin];
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
const activityAt = (offset: number, hour: number) => {
  const localDay = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const date = new Date(`${localDay}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return new Date(`${date.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00:00+07:00`).toISOString();
};
const pdf = (text = 'x') => new File([`%PDF-1.4\n${text}`], 'Nhật ký tuần 1.pdf', { type: 'application/pdf' });
const upload = (files: File[], note = '') => {
  const form = new FormData();
  form.append('note', note);
  for (const file of files) form.append('files', file);
  return form;
};

let planId: string;
let groupId: string;
let enrollments: { id: string; studentId: string; studentCode: string }[];

test('search ignores case and accents', async () => {
  assert.equal((await manager.get('/students?search=nguyen%20thi%20anh')).meta.total, 1);
  assert.equal((await manager.get('/students?search=DANG')).data[0].fullName, 'Đặng Quốc Cường');
  assert.equal((await manager.get('/host-schools?search=duc%20canh')).meta.total, 1);
  assert.equal((await admin.get('/users?search=TK001')).data[0].username, 'admin');
  assert.equal((await manager.get('/students?search=%25')).meta.total, 0);
});

test('duplicates and bad input are refused with a message for the field', async () => {
  const student = { studentCode: 'sv001', fullName: 'Trùng Mã', classId };
  assert.match(await manager.refused(409, 'POST', '/students', student, 'DUPLICATE'), /SV001/);
  await manager.refused(409, 'POST', '/students', { ...student, studentCode: 'SV9', email: 'SV001@EXAMPLE.edu.vn' }, 'DUPLICATE');
  assert.equal(await manager.refused(400, 'POST', '/students', { ...student, fullName: '  ' }), 'Vui lòng nhập họ và tên.');
  assert.equal(await manager.refused(400, 'POST', '/students', { ...student, email: 'abc' }), 'Email không đúng định dạng.');
  await manager.refused(400, 'POST', '/plans', { code: 'X', name: 'X', academicYearId, startDate: '2026-02-31', endDate: '2026-03-01' });
  await manager.refused(422, 'POST', '/plans', { code: 'X', name: 'X', academicYearId, startDate: dayFromNow(-300), endDate: dayFromNow(1) });
});

test('a plan needs its settings before it can be submitted, then locks', async () => {
  const bare = await manager.post('/plans', { code: 'KH-00', name: 'Chưa đủ', academicYearId, startDate: dayFromNow(-10), endDate: dayFromNow(60) });
  assert.match(await manager.refused(422, 'POST', `/plans/${bare.id}/submit`), /trọng số/);
  await manager.refused(422, 'PUT', `/plans/${bare.id}/evaluation-config`, { ...evaluationConfig, lecturerWeight: 50 });
  await manager.delete(`/plans/${bare.id}`);

  planId = await createDraft(manager, academicYearId, 'KH-01');
  await manager.post(`/plans/${planId}/host-schools`, { hostSchoolId: schools[0], quota: 2 });
  await manager.post(`/plans/${planId}/host-schools`, { hostSchoolId: schools[1], quota: 5 });
  await manager.post(`/plans/${planId}/enrollments`, { studentIds: students.map((s) => s.id) });
  await manager.post(`/plans/${planId}/submit`);
  await manager.refused(422, 'PATCH', `/plans/${planId}`, { code: 'KH-01', name: 'Sửa lén', academicYearId, startDate: dayFromNow(-10), endDate: dayFromNow(60) }, 'PLAN_LOCKED');
  await manager.refused(403, 'POST', `/plans/${planId}/approve`);
  assert.equal((await leader.get('/notifications/inbox')).data[0].title, 'Kế hoạch chờ phê duyệt');
});

test('returning needs a reason, and two approvals at once succeed only once', async () => {
  await leader.refused(400, 'POST', `/plans/${planId}/return`, {}, 'REASON_REQUIRED');
  await leader.post(`/plans/${planId}/return`, { reason: 'Bổ sung mục tiêu' });
  assert.equal((await manager.get(`/plans/${planId}`)).submittedBy, null);
  await manager.post(`/plans/${planId}/submit`);
  const answers = await Promise.all([leader.call('POST', `/plans/${planId}/approve`), leader.call('POST', `/plans/${planId}/approve`)]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [204, 409]);
  const { data } = await manager.get(`/plans/${planId}/history`);
  assert.deepEqual(data.map((h: any) => h.toStatus), ['APPROVED', 'SUBMITTED', 'DRAFT', 'SUBMITTED']);
});

test('a quota cannot be exceeded, not even by two requests at the same time', async () => {
  for (const { id } of (await manager.get(`/plans/${planId}/enrollments`)).data) await manager.post(`/enrollments/${id}/confirm`);
  enrollments = (await manager.get(`/plans/${planId}/enrollments`)).data;
  await manager.refused(422, 'POST', `/plans/${planId}/delegations`, { code: 'ĐK01', hostSchoolId: schools[0] });
  for (const id of schools) await manager.post(`/plans/${planId}/host-schools/${id}/confirm`);
  await manager.post(`/plans/${planId}/delegations`, { code: 'ĐK01', hostSchoolId: schools[0] });
  const delegationId = await idOf(manager, `/plans/${planId}/delegations`, () => true);
  assert.match(
    await manager.refused(422, 'POST', `/delegations/${delegationId}/groups`, { name: 'Nhóm 01', mentorId: mentors[1]!.id }), /đúng cơ sở/);
  groupId = (await manager.post(`/delegations/${delegationId}/groups`, { name: 'Nhóm 01', lecturerId: lecturers[0]!.id, mentorId: mentors[0]!.id })).id;
  const second = (await manager.post(`/delegations/${delegationId}/groups`, { name: 'Nhóm 02' })).id;

  const [a, b, c] = enrollments.map((e) => e.id);
  await manager.refused(409, 'POST', `/groups/${groupId}/members`, { enrollmentIds: [a, b, c] }, 'QUOTA_EXCEEDED');
  await manager.post(`/groups/${groupId}/members`, { enrollmentIds: [a] });
  const race = await Promise.all([
    manager.call('POST', `/groups/${groupId}/members`, { enrollmentIds: [b] }), manager.call('POST', `/groups/${second}/members`, { enrollmentIds: [c] }),
  ]);
  assert.deepEqual(race.map((answer) => answer.status).sort(), [204, 409]);
  assert.equal((await manager.get(`/plans/${planId}/host-schools`)).data[0].placed, 2);
  await manager.refused(409, 'PATCH', `/plans/${planId}/host-schools/${schools[0]}`, { quota: 1 }, 'QUOTA_EXCEEDED');

  // From here on the first two students share the first group and the third one waits.
  await manager.patch(`/plans/${planId}/host-schools/${schools[0]}`, { quota: 3 });
  for (const id of [b, c]) {
    const { groupId: current } = await manager.get(`/enrollments/${id}`);
    if (current) await manager.delete(`/groups/${current}/members/${id}`);
  }
  await manager.post(`/groups/${groupId}/members`, { enrollmentIds: [b] });
  await manager.delete(`/groups/${second}`);
});

test('an approved plan is hidden from its people until it is published', async () => {
  assert.equal((await lecturer.get('/plans')).meta.total, 0);
  await students[0]!.client.refused(404, 'GET', `/plans/${planId}`);
  await manager.post(`/plans/${planId}/publish`);
  for (const person of [lecturer, mentor, students[0]!.client]) assert.equal((await person.get('/plans')).data[0].id, planId);
  assert.equal((await students[0]!.client.get('/notifications/unread-count')).count, 1);
});

test('people reach their own group only', async () => {
  for (const outsider of [otherLecturer, otherMentor]) {
    assert.equal((await outsider.get('/plans')).meta.total, 0);
    await outsider.refused(404, 'GET', `/plans/${planId}`);
    await outsider.refused(404, 'GET', `/groups/${groupId}`);
    await outsider.refused(404, 'GET', `/enrollments/${enrollments[0]!.id}`);
    await outsider.refused(404, 'GET', `/enrollments/${enrollments[0]!.id}/submissions`);
    await outsider.refused(404, 'PUT', `/enrollments/${enrollments[0]!.id}/evaluation`, { scores: {} });
  }
  const own = enrollments.find((e) => e.studentId === students[0]!.id)!;
  const other = enrollments.find((e) => e.studentId === students[1]!.id)!;
  await students[0]!.client.get(`/enrollments/${own.id}`);
  await students[0]!.client.refused(404, 'GET', `/enrollments/${other.id}`);
  await students[0]!.client.refused(404, 'GET', `/students/${students[1]!.id}`);
  const { members } = await students[0]!.client.get(`/groups/${groupId}`);
  assert.deepEqual(members.map((m: any) => m.phone), [null, null]);
  const seenBySchool = await mentor.get(`/enrollments/${own.id}`);
  assert.deepEqual([seenBySchool.dateOfBirth, seenBySchool.email, seenBySchool.phone], [null, null, '0900000000']);
  await students[0]!.client.refused(403, 'GET', `/plans/${planId}/enrollments/export`);
  const file = await mentor.get(`/plans/${planId}/enrollments/export?format=xlsx`);
  assert.equal(file.subarray(0, 2).toString(), 'PK');
  assert.equal(file.includes(Buffer.from('SV001@example.edu.vn')), false);
});

test('schedule, attendance and the reason for a move', async () => {
  await lecturer.refused(422, 'POST', `/plans/${planId}/activities`, { title: 'Ngoài thời gian', startAt: hoursFromNow(24 * 90), endAt: hoursFromNow(24 * 90 + 2), groupIds: [groupId] });
  await lecturer.post(`/plans/${planId}/activities`, { title: 'Dự giờ lớp 10A1', location: 'Phòng 201', startAt: activityAt(-2, 9), endAt: activityAt(-1, 15), groupIds: [groupId] });
  await lecturer.post(`/plans/${planId}/activities`, { title: 'Hoạt động trong ngày', startAt: activityAt(0, 8), endAt: activityAt(0, 9), groupIds: [groupId] });
  await lecturer.post(`/plans/${planId}/activities`, { title: 'Họp nhóm', startAt: activityAt(1, 9), endAt: activityAt(1, 15), groupIds: [groupId] });
  const [past, current, future] = (await lecturer.get(`/plans/${planId}/activities`)).data;
  assert.deepEqual([past.display, current.display, future.display], ['OVERDUE', 'ONGOING', 'UPCOMING']);

  const items = enrollments.slice(0, 2).map((e, i) => ({ enrollmentId: e.id, status: i ? 'EXCUSED' : 'PRESENT', note: '' }));
  await mentor.refused(422, 'PUT', `/activities/${future.id}/attendances`, { items });
  await mentor.refused(404, 'PUT', `/activities/${past.id}/attendances`, { items: [{ enrollmentId: enrollments[2]!.id, status: 'PRESENT' }] });
  await mentor.put(`/activities/${past.id}/attendances`, { items });
  await mentor.put(`/activities/${past.id}/attendances`, { items });
  await manager.refused(403, 'PUT', `/activities/${past.id}/attendances`, { items });
  assert.deepEqual((await lecturer.get(`/activities/${past.id}/attendances`)).data.map((row: any) => row.status), ['PRESENT', 'EXCUSED']);
  assert.equal((await lecturer.get(`/activities/${past.id}`)).attendanceDone, 2);
  await mentor.post(`/activities/${past.id}/complete`);
  await mentor.refused(409, 'POST', `/activities/${past.id}/complete`, undefined, 'STATE_CHANGED');

  const moved = { title: 'Họp nhóm', startAt: hoursFromNow(48), endAt: hoursFromNow(50) };
  await lecturer.refused(400, 'PATCH', `/activities/${future.id}`, moved, 'REASON_REQUIRED');
  await lecturer.patch(`/activities/${future.id}`, { ...moved, reason: 'Trùng lịch thi' });
  assert.match((await students[0]!.client.get('/notifications/inbox')).data[0].content, /Trùng lịch thi/);
  const inbox = async (person: typeof admin) => (await person.get('/notifications/inbox?pageSize=100')).data.map((n: any) => n.title);
  const before = await inbox(lecturer);
  await manager.patch(`/activities/${future.id}`, { title: 'Họp nhóm', startAt: hoursFromNow(72), endAt: hoursFromNow(74), reason: 'Đổi phòng' });
  for (const person of [lecturer, mentor, students[0]!.client]) assert.equal((await inbox(person))[0], 'Đổi lịch: Họp nhóm');
  await lecturer.post(`/activities/${future.id}/cancel`, { reason: 'Nghỉ lễ' });
  // The lecturer hears about the change made by the office, but not about their own.
  assert.equal((await inbox(lecturer)).length, before.length + 1);
});

test('an activity keeps its people when the group changes afterwards', async () => {
  const [first, second, third] = enrollments as [any, any, any];
  const past = (await lecturer.get(`/plans/${planId}/activities?search=dự giờ`)).data[0];
  const count = async () => { const a = await lecturer.get(`/activities/${past.id}`); return `${a.attendanceDone}/${a.attendanceTotal}`; };
  const names = async () => (await lecturer.get(`/activities/${past.id}/attendances`)).data.map((row: any) => row.enrollmentId);
  assert.equal(await count(), '2/2');

  // Someone who was in the group and was not marked stays on that session after moving away.
  await lecturer.post(`/plans/${planId}/activities`, { title: 'Buổi chưa điểm danh hết', startAt: hoursAgo(3), endAt: hoursAgo(2), groupIds: [groupId] });
  const partial = (await lecturer.get(`/plans/${planId}/activities?search=chua diem danh`)).data[0];
  await mentor.put(`/activities/${partial.id}/attendances`, { items: [{ enrollmentId: first.id, status: 'PRESENT' }] });

  // The activity is over: one member leaves for another group and a new one joins.
  await db.activity.update({ where: { id: past.id }, data: { createdAt: hoursAgo(4), startAt: hoursAgo(3), endAt: hoursAgo(1) } });
  const setQuota = (quota: number) => manager.patch(`/plans/${planId}/host-schools/${schools[0]}`, { quota });
  await setQuota(3);
  const { delegationId } = await manager.get(`/groups/${groupId}`);
  const { id: otherGroupId } = await manager.post(`/delegations/${delegationId}/groups`, { name: 'Nhóm 02' });
  await manager.post(`/groups/${otherGroupId}/members`, { enrollmentIds: [second.id], reason: 'Cân đối' });
  await manager.post(`/groups/${groupId}/members`, { enrollmentIds: [third.id] });
  assert.equal(await count(), '2/2');
  assert.deepEqual(await names(), [first.id, second.id]);
  const partialNow = await lecturer.get(`/activities/${partial.id}`);
  assert.equal(`${partialNow.attendanceDone}/${partialNow.attendanceTotal}`, '1/2');
  assert.deepEqual((await lecturer.get(`/activities/${partial.id}/attendances`)).data.map((row: any) => row.enrollmentId), [first.id, second.id]);
  assert.deepEqual((await manager.get(`/enrollments/${third.id}`)).attendance.map((a: any) => a.title), ['Họp nhóm']);
  await mentor.refused(404, 'PUT', `/activities/${past.id}/attendances`, { items: [{ enrollmentId: third.id, status: 'PRESENT' }] });
  await mentor.put(`/activities/${past.id}/attendances`, { items: [{ enrollmentId: second.id, status: 'PRESENT' }] });

  await manager.delete(`/groups/${groupId}/members/${third.id}`);
  await manager.post(`/groups/${groupId}/members`, { enrollmentIds: [second.id], reason: 'Trở lại' });
  await manager.delete(`/groups/${otherGroupId}`);
  await setQuota(2);
  assert.equal(await count(), '2/2');
  await lecturer.post(`/activities/${partial.id}/cancel`, { reason: 'Kết thúc ca thử' });
});

test('evidence is checked by its content, reviewed by the right side and kept in attempts', async () => {
  const [requirement] = (await manager.get(`/plans/${planId}/requirements`)).data;
  const student = students[0]!.client;
  const own = enrollments.find((e) => e.studentId === students[0]!.id)!;
  const url = `/enrollments/${own.id}/requirements/${requirement.id}/submissions`;
  assert.match(await student.refused(422, 'POST', url, upload([new File(['MZ...'], 'virus.pdf')])), /virus\.pdf/);
  await student.refused(422, 'POST', url, upload([]));
  await student.refused(422, 'POST', url, upload(Array.from({ length: 6 }, () => pdf())));
  await student.refused(413, 'POST', url, upload([new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'to.pdf')]));
  await students[1]!.client.refused(404, 'POST', url, upload([pdf()]));

  const twice = await Promise.all([student.call('POST', url, upload([pdf('a')], 'Lần một')), student.call('POST', url, upload([pdf('a')], 'Lần một'))]);
  assert.deepEqual(twice.map((answer) => answer.status).sort(), [204, 409]);
  let [item] = (await lecturer.get(`/enrollments/${own.id}/submissions`)).data;
  assert.equal(item.canReview, true);
  assert.equal(item.attempts[0].files[0].originalName, 'Nhật ký tuần 1.pdf');
  const file = await lecturer.call('GET', `/submission-files/${item.attempts[0].files[0].id}/download`);
  assert.equal(file.body.toString(), '%PDF-1.4\na');
  assert.match(file.headers.get('content-disposition')!, /^attachment/);
  for (const outsider of [otherLecturer, students[1]!.client]) await outsider.refused(404, 'GET', `/submission-files/${item.attempts[0].files[0].id}/download`);

  await mentor.refused(403, 'POST', `/submissions/${item.attempts[0].id}/confirm`, {});
  await lecturer.refused(400, 'POST', `/submissions/${item.attempts[0].id}/request-revision`, {}, 'REASON_REQUIRED');
  await lecturer.post(`/submissions/${item.attempts[0].id}/request-revision`, { reason: 'Thiếu chữ ký' });
  await student.post(url, upload([pdf('b')]));
  [item] = (await student.get(`/enrollments/${own.id}/submissions`)).data;
  assert.equal(item.canSubmit, false);
  assert.equal(item.blockedReason, 'Đang chờ duyệt');
  assert.deepEqual(item.attempts.map((s: any) => s.status), ['SUBMITTED', 'NEEDS_REVISION']);
  await student.post(`/submissions/${item.attempts[0].id}/recall`);
  await student.post(url, upload([pdf('c')]));
  const waiting = (await lecturer.get(`/plans/${planId}/submissions?mine=1`)).data;
  assert.equal(waiting.length, 1);
  await lecturer.post(`/submissions/${waiting[0].submissionId}/confirm`, { comment: 'Tốt' });
  [item] = (await student.get(`/enrollments/${own.id}/submissions`)).data;
  assert.equal(item.blockedReason, 'Đã xác nhận');
  assert.equal(item.canSubmit, false);
  await student.refused(409, 'POST', url, upload([pdf('d')]), 'STATE_CHANGED');
});

test('feedback is private until it is sent and fixed afterwards', async () => {
  const own = enrollments.find((e) => e.studentId === students[0]!.id)!;
  const { id } = await lecturer.post(`/enrollments/${own.id}/feedbacks`, { content: 'Cần chủ động hơn' });
  for (const reader of [students[0]!.client, mentor, manager]) assert.equal((await reader.get(`/enrollments/${own.id}/feedbacks`)).data.length, 0);
  await mentor.refused(404, 'PATCH', `/feedbacks/${id}`, { content: 'Sửa hộ' });
  await lecturer.post(`/feedbacks/${id}/send`);
  assert.equal((await students[0]!.client.get(`/enrollments/${own.id}/feedbacks`)).data[0].authorName, 'TS. Phạm Minh Đức');
  await lecturer.refused(422, 'PATCH', `/feedbacks/${id}`, { content: 'Đổi ý' });
  await lecturer.refused(422, 'DELETE', `/feedbacks/${id}`);
});

test('scores, results, publishing and reopening', async () => {
  const [first, second] = enrollments as [typeof enrollments[number], typeof enrollments[number]];
  const score = async (client: typeof admin, enrollmentId: string, values: number[]) => {
    const { criteria } = await client.get(`/enrollments/${enrollmentId}/evaluation`);
    return { scores: Object.fromEntries(criteria.map((k: any, i: number) => [k.id, values[i]])), comment: 'Nhận xét chung' };
  };
  await manager.refused(403, 'PUT', `/enrollments/${first.id}/evaluation`, { scores: {} });
  await lecturer.refused(422, 'PUT', `/enrollments/${first.id}/evaluation`, await score(lecturer, first.id, [11, 1]));
  await lecturer.put(`/enrollments/${first.id}/evaluation`, await score(lecturer, first.id, [8]));
  await lecturer.refused(422, 'POST', `/enrollments/${first.id}/evaluation/submit`, await score(lecturer, first.id, [8]));
  await lecturer.post(`/enrollments/${first.id}/evaluation/submit`, await score(lecturer, first.id, [8, 17]));
  await lecturer.refused(409, 'PUT', `/enrollments/${first.id}/evaluation`, await score(lecturer, first.id, [9, 9]), 'STATE_CHANGED');
  const board = (client: typeof admin) => client.get(`/plans/${planId}/evaluations`);
  const rowOf = async (client: typeof admin, id: string) => (await board(client)).data.find((r: any) => r.enrollmentId === id);
  assert.deepEqual([(await rowOf(lecturer, first.id)).state, (await rowOf(lecturer, second.id)).state], ['WAITING', 'NOT_STARTED']);
  await lecturer.refused(409, 'POST', `/plans/${planId}/results/publish`, { enrollmentIds: [first.id] }, 'STATE_CHANGED');

  // The result is worked out as soon as the second form comes in, whichever side is last.
  await mentor.post(`/enrollments/${first.id}/evaluation/submit`, await score(mentor, first.id, [9]));
  await mentor.post(`/enrollments/${second.id}/evaluation/submit`, await score(mentor, second.id, [9.5]));
  // The lecturer scores without knowing the mentor's score.
  assert.deepEqual((await rowOf(lecturer, second.id)).overall.mentor, { status: 'SUBMITTED', score: null, comment: null });
  assert.deepEqual((await lecturer.get(`/enrollments/${second.id}/evaluation`)).mentor, { status: 'SUBMITTED', score: null, comment: null });
  await lecturer.post(`/enrollments/${second.id}/evaluation/submit`, await score(lecturer, second.id, [9, 18]));
  const ready = await rowOf(lecturer, first.id);
  assert.deepEqual([ready.state, ready.canEdit, ready.overall.mentor.score, ready.overall.finalScore, ready.overall.gradeLabel, ready.overall.evidence], ['READY', false, 9, 8.73, 'Giỏi', 'COMPLETE']);
  // The mentor scores for the school only: no other score, no result, no say in publishing.
  const seen = await rowOf(mentor, first.id);
  assert.deepEqual([seen.state, seen.totalScore, seen.overall, (await mentor.get(`/enrollments/${first.id}/evaluation`)).mentor], ['SUBMITTED', 9, null, null]);
  // (8 + 17) / 30 gives 8.33; 8.33 x 40% + 9 x 60% gives 8.73.
  const { result } = await manager.get(`/enrollments/${first.id}/result`);
  assert.deepEqual([result.lecturerScore, result.mentorScore, result.finalScore, result.gradeLabel], [8.33, 9, 8.73, 'Giỏi']);
  for (const reader of [students[0]!.client, mentor]) assert.equal((await reader.get(`/enrollments/${first.id}/result`)).result, null);
  assert.equal((await lecturer.get(`/enrollments/${first.id}/result`)).result.finalScore, 8.73);

  const publish = `/plans/${planId}/results/publish`;
  const hold = `/plans/${planId}/results/hold`;
  for (const person of [mentor, leader, students[0]!.client]) {
    await person.refused(403, 'POST', publish, { enrollmentIds: [first.id] });
    await person.refused(403, 'POST', hold, { enrollmentIds: [first.id], reason: 'x' });
  }
  await otherLecturer.refused(404, 'POST', publish, { enrollmentIds: [first.id] });
  await otherLecturer.refused(404, 'POST', publish);
  await lecturer.refused(400, 'POST', hold, { enrollmentIds: [first.id] }, 'REASON_REQUIRED');
  assert.deepEqual(await lecturer.post(hold, { enrollmentIds: [first.id], reason: 'Chờ xác minh giờ dạy' }), { held: 1 });
  const held = (await manager.get(`/plans/${planId}/results?status=HELD`)).data;
  assert.deepEqual(held.map((r: any) => [r.enrollmentId, r.holdReason]), [[first.id, 'Chờ xác minh giờ dạy']]);
  assert.equal((await students[0]!.client.get(`/enrollments/${first.id}/result`)).result, null);

  // Evidence that still waits for a decision holds the result back, because the decision could change the outcome.
  const [requirement] = (await manager.get(`/plans/${planId}/requirements`)).data;
  await students[1]!.client.post(`/enrollments/${second.id}/requirements/${requirement.id}/submissions`, upload([pdf('e')]));
  // Publishing everything passes over a result on hold. Choosing it by name publishes it.
  assert.match(await manager.refused(422, 'POST', publish), /Vũ Đình Bảo/);
  assert.equal((await rowOf(lecturer, second.id)).overall.evidence, 'WAITING');
  assert.deepEqual(await lecturer.post(publish, { enrollmentIds: [first.id, second.id] }), { published: 1, undecided: ['Vũ Đình Bảo'] });
  const [{ submissionId }] = (await lecturer.get(`/plans/${planId}/submissions?mine=1`)).data;
  await lecturer.post(`/submissions/${submissionId}/request-revision`, { reason: 'Thiếu chữ ký' });

  // The second student has a good score but no confirmed evidence, so the placement is not completed (BR-20).
  assert.deepEqual(await manager.post(publish), { published: 1, undecided: [] });
  await leader.refused(422, 'POST', `/plans/${planId}/cancel`, { reason: 'Nhầm' });
  assert.equal((await students[0]!.client.get(`/enrollments/${first.id}/result`)).result.outcome, 'COMPLETED');
  assert.equal((await manager.get(`/enrollments/${second.id}`)).status, 'NOT_COMPLETED');

  const row = (await manager.get(`/plans/${planId}/results`)).data.find((r: any) => r.enrollmentId === first.id);
  await manager.refused(422, 'POST', `/evaluations/${row.lecturerForm.id}/reopen`, { reason: 'Nhập nhầm' });
  assert.deepEqual((await manager.get(`/enrollments/${first.id}/result`)).history, []);
  await otherLecturer.refused(404, 'POST', `/enrollments/${first.id}/result/recall`, { reason: 'Nhập nhầm' });
  await mentor.refused(403, 'POST', `/enrollments/${first.id}/result/recall`, { reason: 'Nhập nhầm' });
  await lecturer.refused(400, 'POST', `/enrollments/${first.id}/result/recall`, {}, 'REASON_REQUIRED');
  await lecturer.post(`/enrollments/${first.id}/result/recall`, { reason: 'Nhập nhầm' });
  await lecturer.refused(409, 'POST', `/enrollments/${first.id}/result/recall`, { reason: 'Nhập nhầm' }, 'STATE_CHANGED');
  // The student is told, without the reason, and only the office reads the version that was replaced.
  const notices = async (client: typeof admin) => (await client.get('/notifications/inbox')).data.filter((n: any) => n.title === 'Kết quả kiến tập đang được xem xét lại');
  const [notice, ...others] = await notices(students[0]!.client);
  assert.deepEqual([others.length, notice.content.includes('Nhập nhầm')], [0, false]);
  assert.equal((await notices(students[1]!.client)).length, 0);
  for (const reader of [students[0]!.client, mentor]) assert.deepEqual(await reader.get(`/enrollments/${first.id}/result`), { result: null, history: [] });
  for (const reader of [manager, leader]) {
    const { result: current, history: [version, ...older] } = await reader.get(`/enrollments/${first.id}/result`);
    assert.deepEqual([current.status, current.finalScore, older.length], ['HELD', 8.73, 0]);
    assert.deepEqual([version.lecturerScore, version.mentorScore, version.finalScore, version.gradeLabel, version.outcome, version.reason], [8.33, 9, 8.73, 'Giỏi', 'COMPLETED', 'Nhập nhầm']);
  }
  await assert.rejects(db.resultVersion.updateMany({ data: { finalScore: 10 } }));
  await assert.rejects(db.resultVersion.deleteMany());
  // Taking a result back does not open the form. Only the office does, so a score is never changed unseen.
  await lecturer.refused(409, 'PUT', `/enrollments/${first.id}/evaluation`, await score(lecturer, first.id, [10, 20]), 'STATE_CHANGED');
  await lecturer.refused(403, 'POST', `/evaluations/${row.lecturerForm.id}/reopen`, { reason: 'Nhập nhầm' });
  await manager.post(`/evaluations/${row.lecturerForm.id}/reopen`, { reason: 'Nhập nhầm' });
  assert.equal((await manager.get(`/enrollments/${first.id}/result`)).result, null);
  await lecturer.post(`/enrollments/${first.id}/evaluation/submit`, await score(lecturer, first.id, [10, 20]));
  assert.equal((await notices(students[0]!.client)).length, 1);
  assert.deepEqual(await lecturer.post(publish, { enrollmentIds: [first.id] }), { published: 1, undecided: [] });
  const latest = await manager.get(`/enrollments/${first.id}/result`);
  assert.deepEqual([latest.result.finalScore, latest.history.map((v: any) => v.finalScore)], [9.4, [8.73]]);
  assert.deepEqual((await students[0]!.client.get(`/enrollments/${first.id}/result`)).history, []);
});

test('reports and dashboards count what happened', async () => {
  const summary = await leader.get(`/plans/${planId}/reports/summary`);
  assert.deepEqual([summary.students, summary.schools, summary.groups], [3, 2, 1]);
  assert.deepEqual(summary.progress.map((m: any) => [m.key, m.done, m.total]), [['activities', 1, 2], ['profiles', 3, 3], ['journals', 0, 0], ['evidence', 1, 3], ['results', 2, 3]]);
  assert.deepEqual(summary.grades, [{ label: 'Giỏi', count: 2 }, { label: 'Đạt', count: 0 }, { label: 'Chưa đạt', count: 0 }]);
  assert.deepEqual((await leader.get(`/plans/${planId}/reports/by-school`)).data.map((r: any) => r.students), [2, 0]);
  assert.equal((await leader.get(`/plans/${planId}/reports/by-group`)).data[0].sub, 'TS. Phạm Minh Đức');
  for (const person of [admin, manager, leader, lecturer, mentor, students[0]!.client]) {
    const board = await person.get(`/dashboard?planId=${planId}`);
    assert.equal(board.stats.length, 4);
    assert.ok(Array.isArray(board.tasks));
    assert.ok(Array.isArray(board.agenda));
  }
  const studentBoard = await students[0]!.client.get(`/dashboard?planId=${planId}`);
  assert.ok(studentBoard.tasks.length > 0);
  assert.equal(studentBoard.agenda.length <= 4, true);
  assert.equal((await students[0]!.client.get(`/dashboard?planId=${planId}`)).stats[3].value, '9,40');
});

test('a closed plan can only be read', async () => {
  const draft = await lecturer.post(`/enrollments/${enrollments[0]!.id}/feedbacks`, { content: 'Bản nháp chưa gửi' });
  assert.match(await manager.refused(422, 'POST', `/plans/${planId}/close`), /1 sinh viên/);
  await manager.post(`/enrollments/${enrollments[2]!.id}/withdraw`, { reason: 'Chuyển trường' });
  await manager.post(`/plans/${planId}/close`);
  await manager.refused(422, 'POST', `/enrollments/${enrollments[0]!.id}/result/recall`, { reason: 'Muộn' }, 'PLAN_LOCKED');
  await lecturer.refused(422, 'POST', `/enrollments/${enrollments[0]!.id}/feedbacks`, { content: 'Muộn' }, 'PLAN_LOCKED');
  await lecturer.refused(422, 'PATCH', `/feedbacks/${draft.id}`, { content: 'Muộn' }, 'PLAN_LOCKED');
  await lecturer.refused(422, 'DELETE', `/feedbacks/${draft.id}`, undefined, 'PLAN_LOCKED');
  assert.equal((await students[0]!.client.get(`/enrollments/${enrollments[0]!.id}/result`)).result.finalScore, 9.4);
});

test('notifications reach the chosen people, and system texts follow the language of the reader', async () => {
  const { id } = await manager.post('/notifications', { title: 'Họp tổng kết', content: 'Thứ Sáu, 14 giờ', targetRole: 'LECTURER', targetPlanId: planId });
  assert.equal((await manager.get('/notifications')).data[0].recipientCount, 1);
  assert.equal((await manager.post(`/notifications/${id}/send`)).count, 1);
  assert.equal((await lecturer.get('/notifications/inbox?status=UNREAD')).data[0].title, 'Họp tổng kết');
  assert.equal((await otherLecturer.get('/notifications/inbox')).meta.total, 0);
  await lecturer.refused(422, 'POST', '/notifications', { title: 'a', content: 'b', targetPlanId: planId });
  await otherLecturer.refused(404, 'POST', '/notifications', { title: 'a', content: 'b', targetPlanId: planId, targetGroupId: groupId });

  const student = students[0]!.client;
  student.lang = 'en';
  const titles = (await student.get('/notifications/inbox?pageSize=100')).data.map((n: any) => n.title);
  assert.ok(titles.includes('Placement results have been published'), titles.join(' | '));
  student.lang = 'vi';

  const unread = await lecturer.get('/notifications/inbox?status=UNREAD&pageSize=20');
  assert.ok(unread.data.length >= 4);
  const ids = unread.data.slice(0, 3).map((row: any) => row.id);
  const left = unread.data[3].id;
  assert.equal((await lecturer.post('/notifications/read-selected', { ids })).updated, 3);
  const still = (await lecturer.get('/notifications/inbox?status=UNREAD&pageSize=100')).data.map((row: any) => row.id);
  for (const id of ids) assert.equal(still.includes(id), false);
  assert.ok(still.includes(left));
});

test('an administrator cannot run a plan, and nobody approves their own', async () => {
  await admin.refused(403, 'POST', '/plans', {});
  await admin.refused(403, 'GET', '/plans');
  const { id: userId } = await admin.post('/users', { username: 'kiemnhiem', fullName: 'Kiêm Nhiệm', roles: ['MANAGER', 'LEADER'] });
  const both = await server.firstVisit(admin, userId, 'kiemnhiem');
  both.role = 'MANAGER';
  const own = await createDraft(both, academicYearId, 'KH-03');
  await both.post(`/plans/${own}/submit`);
  both.role = 'LEADER';
  assert.match(await both.refused(422, 'POST', `/plans/${own}/approve`), /không được tự phê duyệt/);
  await leader.post(`/plans/${own}/approve`);
  const plan = await manager.get(`/plans/${own}`);
  assert.equal(plan.status, 'APPROVED');
  assert.notEqual(plan.submittedBy.id, plan.approvedBy.id);
});

test('the audit log names who did what, can be searched and cannot be changed', async () => {
  const log = (await admin.get('/audit-logs?search=phe%20duyet')).data;
  assert.ok(log.some((row: any) => row.label === 'Phê duyệt kế hoạch Kiến tập KH-01' && row.actor === 'Lê Văn Lãnh Đạo' && row.actorRole === 'LEADER'));
  admin.lang = 'en';
  assert.ok((await admin.get('/audit-logs?search=approved')).data.some((row: any) => row.label.includes('KH-01')));
  admin.lang = 'vi';
  await assert.rejects(server.db.$executeRaw`DELETE FROM audit_logs`);
  await assert.rejects(server.db.$executeRaw`UPDATE audit_logs SET label = 'x'`);
});
