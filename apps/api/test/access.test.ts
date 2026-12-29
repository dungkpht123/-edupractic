// Sign-in, sessions and who may call which route.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { dayFromNow, PASSWORD, startServer } from './server.ts';
import { createPeople } from './world.ts';

const server = await startServer('access');
const { admin, client, db } = server;
const people = await createPeople(server);

const { paths } = (await (await fetch(server.base.replace('/v1', '/docs-json'))).json()) as { paths: Record<string, Record<string, unknown>> };
const id = '00000000-0000-7000-8000-000000000000';
const routes = Object.entries(paths).flatMap(([path, methods]) =>
  Object.keys(methods).map((method) => ({ method: method.toUpperCase(), name: `${method.toUpperCase()} ${path.replace('/api/v1', '')}`, url: path.replace('/api/v1', '').replace(/\{\w+\}/g, id) })));

/** The routes that answer 403 to this account, whatever the data. */
async function closedTo(person: typeof admin) {
  const closed = [];
  for (const route of routes) if (!route.url.startsWith('/auth/') && (await person.call(route.method, route.url)).status === 403) closed.push(route.name);
  return closed;
}

test('every route but four needs a sign-in', async () => {
  assert.ok(routes.length > 90, `${routes.length} routes`);
  const open = [];
  for (const route of routes) if ((await client().call(route.method, route.url, route.method === 'GET' ? undefined : {})).body.message !== 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.') open.push(route.name);
  assert.deepEqual(open.sort(), ['GET /health', 'POST /auth/login', 'POST /auth/logout', 'POST /auth/refresh']);
});

test('a pure administrator stays in accounts, catalogs, the log, their own details and their mailbox', async () => {
  const allowed = new Set([
    'GET /health',
    'GET /users', 'POST /users', 'PATCH /users/{id}', 'PUT /users/{id}/roles', 'POST /users/{id}/activate', 'POST /users/{id}/reset-password',
    'POST /users/{id}/lock', 'POST /users/{id}/unlock', 'GET /users/export', 'GET /audit-logs', 'GET /audit-logs/export',
    'GET /academic-years', 'POST /academic-years', 'PATCH /academic-years/{id}', 'GET /academic-years/export',
    'GET /majors', 'POST /majors', 'PATCH /majors/{id}', 'GET /majors/export',
    'GET /classes', 'POST /classes', 'PATCH /classes/{id}', 'GET /classes/export',
    'GET /dashboard', 'GET /role-permissions/mine', 'GET /profile', 'PATCH /profile',
    'GET /notifications/inbox', 'GET /notifications/unread-count', 'POST /notifications/read-all', 'POST /notifications/read-selected', 'POST /notifications/{id}/read',
    'GET /site-ratings/mine', 'PUT /site-ratings/mine', 'GET /site-ratings', 'GET /site-ratings/export',
  ]);
  const closed = new Set(await closedTo(admin));
  const wrong = routes.filter((route) => !route.url.startsWith('/auth/') && closed.has(route.name) === allowed.has(route.name)).map((route) => route.name);
  assert.deepEqual(wrong, []);
});

test('accounts: the manager runs them, the leader reads them, the others stay out', async () => {
  const reading = ['GET /users', 'GET /audit-logs'];
  const changing = ['POST /users', 'PATCH /users/{id}', 'PUT /users/{id}/roles', 'POST /users/{id}/activate', 'POST /users/{id}/lock', 'POST /users/{id}/unlock', 'POST /users/{id}/reset-password'];
  const outside = [people.lecturers[0]!, people.mentors[0]!, people.students[0]!].map(({ client: person }) => person);
  const expected: [typeof admin, string[]][] = [[people.manager, []], [people.leader, changing], ...outside.map((person): [typeof admin, string[]] => [person, [...reading, ...changing]])];
  for (const [person, wanted] of expected) {
    const closed = await closedTo(person);
    assert.deepEqual([...reading, ...changing].filter((name) => closed.includes(name)), wanted);
    assert.ok(closed.includes('POST /majors'));
  }
});

test('a manager looks after every account except the administrators and their own roles', async () => {
  const { manager } = people;
  const { id: adminId } = (await admin.get('/users?search=admin')).data[0];
  await manager.refused(422, 'POST', `/users/${adminId}/reset-password`);
  await manager.refused(422, 'POST', `/users/${adminId}/lock`);
  await manager.refused(422, 'PATCH', `/users/${adminId}`, { fullName: 'Đổi tên' });
  await manager.refused(422, 'PUT', `/users/${adminId}/roles`, { roles: ['LEADER'] });
  await manager.refused(422, 'POST', '/users', { username: 'lenquyen', fullName: 'Lên Quyền', roles: ['ADMIN'] });
  const { id: own } = (await manager.get('/users?search=quanly')).data[0];
  await manager.refused(422, 'PUT', `/users/${own}/roles`, { roles: ['MANAGER', 'LEADER'] });

  const created = await manager.post('/users', { username: 'lanhdao2', fullName: 'Lãnh Đạo Hai', roles: ['LEADER'] });
  await manager.refused(422, 'PUT', `/users/${created.id}/roles`, { roles: ['ADMIN'] });
  const { temporaryPassword } = await manager.post(`/users/${created.id}/activate`);
  await client().login('lanhdao2', temporaryPassword);
  await manager.post(`/users/${created.id}/lock`);
  await client().refused(401, 'POST', '/auth/login', { username: 'lanhdao2', password: temporaryPassword });
});

test('students can only read, hand in, check in and write to their supervisors', async () => {
  const closed = new Set(await closedTo(people.students[0]!.client));
  assert.deepEqual(routes.map((r) => r.name).filter((name) => !name.startsWith('GET') && !name.includes('/auth/') && !closed.has(name)).sort(), [
    'DELETE /journal/{id}', 'PATCH /journal/{id}', 'PATCH /profile', 'PATCH /students/me/contact', 'POST /activities/{id}/check-in', 'POST /enrollments/{id}/journal',
    'POST /enrollments/{id}/requirements/{requirementId}/submissions', 'POST /homework-submissions/{id}/recall', 'POST /homework/{id}/submissions', 'POST /journal/{id}/submit', 'POST /notifications/read-all', 'POST /notifications/read-selected',
    'POST /notifications/{id}/read', 'POST /submissions/{id}/recall', 'POST /threads/{id}/messages', 'POST /threads/{id}/read', 'PUT /site-ratings/mine',
  ]);
});

test('a role must be held, and extra fields are ignored', async () => {
  const person = people.students[0]!.client;
  person.role = 'ADMIN';
  await person.refused(403, 'GET', '/users');
  person.role = null;
  const before = await person.get('/auth/me');
  await person.patch('/students/me/contact', { phone: '0911', email: before.email, roles: ['ADMIN'], status: 'LOCKED', fullName: 'Tên Khác', username: 'admin' });
  assert.deepEqual(await person.get('/auth/me'), { ...before, phone: '0911' });
});

test('a temporary password opens nothing but the password form', async () => {
  const { id: userId } = await admin.post('/users', { username: 'moi', fullName: 'Người Mới', roles: ['MANAGER'] });
  const { temporaryPassword } = await admin.post(`/users/${userId}/activate`);
  const person = await client().login('moi', temporaryPassword);
  await person.refused(403, 'GET', '/plans', undefined, 'PASSWORD_CHANGE_REQUIRED');
  await person.refused(422, 'POST', '/auth/change-password', { currentPassword: 'sai', newPassword: PASSWORD });
  await person.refused(422, 'POST', '/auth/change-password', { currentPassword: temporaryPassword, newPassword: 'ngan' });
  await person.refused(422, 'POST', '/auth/change-password', { currentPassword: temporaryPassword, newPassword: '1234567890' });
  await person.post('/auth/change-password', { currentPassword: temporaryPassword, newPassword: PASSWORD });
  await person.get('/plans');
});

test('a refresh token works once, and a copy that comes back later ends the session', async () => {
  const person = await client().login('lanhdao', PASSWORD);
  const stolen = person.cookie!;
  assert.ok((await person.post('/auth/refresh')).accessToken);
  assert.notEqual(person.cookie, stolen);
  await person.get('/plans');

  const thief = client();
  thief.cookie = stolen;
  await db.$executeRaw`UPDATE refresh_tokens SET used_at = used_at - interval '11 seconds' WHERE used_at IS NOT NULL`;
  await thief.refused(401, 'POST', '/auth/refresh');
  await person.refused(401, 'GET', '/plans');
  await person.refused(401, 'POST', '/auth/refresh');
  const stored = await db.refreshToken.findMany({ select: { tokenHash: true } });
  assert.ok(stored.every((row) => !stolen.includes(row.tokenHash)));
});

test('signing out, locking and resetting a password end a session at once', async () => {
  const person = await client().login('lanhdao', PASSWORD);
  await person.post('/auth/logout');
  await person.refused(401, 'GET', '/plans');

  const { id: userId } = (await admin.get('/users?search=lanhdao')).data[0];
  await person.login('lanhdao', PASSWORD);
  await admin.post(`/users/${userId}/lock`);
  await person.refused(401, 'GET', '/plans');
  await person.refused(401, 'POST', '/auth/login', { username: 'lanhdao', password: PASSWORD });
  await admin.post(`/users/${userId}/unlock`);
  await person.login('lanhdao', PASSWORD);
  await admin.post(`/users/${userId}/reset-password`);
  await person.refused(401, 'GET', '/plans');

  const { id: adminId } = (await admin.get('/users?search=admin')).data[0];
  await admin.refused(422, 'POST', `/users/${adminId}/lock`);
  await admin.refused(422, 'PUT', `/users/${adminId}/roles`, { roles: ['MANAGER'] });
  await admin.refused(422, 'PUT', `/users/${adminId}/roles`, { roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER'] });
  const chief = await client().login('admin', 'admin');
  chief.role = 'SUPER_ADMIN';
  await chief.put(`/users/${adminId}/roles`, { roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER'] });
  await chief.refused(422, 'PUT', `/users/${adminId}/roles`, { roles: ['ADMIN', 'MANAGER'] });
  await chief.put(`/users/${adminId}/roles`, { roles: ['ADMIN', 'SUPER_ADMIN'] });
});

test('five wrong passwords lock the account for a while, with the same answer as an unknown name', async () => {
  const unknown = await client().refused(401, 'POST', '/auth/login', { username: 'khongco', password: 'x' });
  for (let i = 0; i < 5; i++) assert.equal(await client().refused(401, 'POST', '/auth/login', { username: 'quanly', password: 'x' }), unknown);
  assert.equal(await client().refused(401, 'POST', '/auth/login', { username: 'quanly', password: PASSWORD }), unknown);
  await db.$executeRaw`UPDATE users SET locked_until = now() - interval '1 second' WHERE username = 'quanly'`;
  await client().login('QUANLY', PASSWORD);
});

test('the email address works in place of the username', async () => {
  const { id } = (await admin.get('/users?search=quanly')).data[0];
  await db.user.update({ where: { id }, data: { email: 'quanly@example.edu.vn' } });
  await (await client().login('QuanLy@example.edu.vn', PASSWORD)).get('/plans');
  await client().refused(401, 'POST', '/auth/login', { username: 'khac@example.edu.vn', password: PASSWORD });
});

test('a session lasts one day, a refresh does not extend it, and then the person signs in again', async () => {
  const person = client();
  const login = await person.call('POST', '/auth/login', { username: 'quanly', password: PASSWORD, remember: true });
  person.token = login.body.accessToken;
  const first = login.headers.getSetCookie()[0]!;
  assert.match(first, /HttpOnly; SameSite=Strict/);
  const firstAge = Number(/Max-Age=(\d+)/.exec(first)?.[1]);
  assert.ok(firstAge > 86_000 && firstAge <= 86_400, first.replace(/=[^;]+/, '=…'));

  const before = await db.refreshToken.findFirstOrThrow({ where: { user: { username: 'quanly' }, usedAt: null, revokedAt: null }, orderBy: { createdAt: 'desc' } });
  const refresh = await person.call('POST', '/auth/refresh');
  const second = refresh.headers.getSetCookie()[0]!;
  const secondAge = Number(/Max-Age=(\d+)/.exec(second)?.[1]);
  assert.ok(secondAge > 0 && secondAge <= firstAge, second.replace(/=[^;]+/, '=…'));
  const after = await db.refreshToken.findFirstOrThrow({ where: { familyId: before.familyId, usedAt: null, revokedAt: null } });
  assert.equal(after.expiresAt.getTime(), before.expiresAt.getTime());

  await db.$executeRaw`UPDATE refresh_tokens SET expires_at = now() - interval '1 second' WHERE family_id = ${before.familyId}::uuid`;
  await person.refused(401, 'GET', '/plans');
  await person.refused(401, 'POST', '/auth/refresh');
});

test('the data of Vinh University can be added again without touching what the office has edited', async () => {
  const run = () => execFileSync(process.execPath, ['prisma/import-vinh.ts'], { encoding: 'utf8' });
  const data = JSON.parse(readFileSync('prisma/data/vinh-university.json', 'utf8'));
  assert.match(run(), new RegExp(`Added ${data.majors.length} of ${data.majors.length} majors and ${data.hostSchools.length} of`));
  const school = (await people.manager.get('/host-schools?search=le viet thuat')).data[0];
  assert.equal(school.code, 'NA147');
  await people.manager.patch(`/host-schools/${school.id}`, { ...school, address: 'Địa chỉ đã kiểm tra' });
  assert.match(run(), /Added 0 of \d+ majors and 0 of \d+ schools/);
  assert.equal((await people.manager.get(`/host-schools/${school.id}`)).address, 'Địa chỉ đã kiểm tra');
});

test('the audit log pages past five thousand matches', async () => {
  await db.auditLog.createMany({
    data: Array.from({ length: 5001 }, (_, index) => ({ action: 'test.marker', label: 'Dòng thử {n}', params: { n: index }, entityType: 'marker', reason: 'tu-khoa-5001' })),
  });
  const first = await admin.get('/audit-logs?search=tu-khoa-5001&entityType=marker&action=test.marker&pageSize=20&page=1');
  assert.equal(first.meta.total, 5001);
  const last = await admin.get('/audit-logs?search=tu-khoa-5001&entityType=marker&pageSize=20&page=251');
  assert.equal(last.data.length, 1);
  assert.equal(new Set([...first.data, ...last.data].map((row) => row.id)).size, first.data.length + last.data.length);
  assert.equal((await admin.get('/audit-logs?search=tu-khoa-5001&entityType=user')).meta.total, 0);
  const file = await admin.get('/audit-logs/export?format=xlsx&search=tu-khoa-5001&entityType=marker');
  assert.equal(file.subarray(0, 2).toString(), 'PK');
  const empty = await admin.get('/audit-logs/export?format=pdf&search=khong-the-khop-zzzz');
  assert.equal(empty.subarray(0, 5).toString(), '%PDF-');
});

test('list exports follow the same role as the list', async () => {
  const file = await people.manager.get('/lecturers/export?format=xlsx');
  assert.equal(file.subarray(0, 2).toString(), 'PK');
  await people.students[0]!.client.refused(403, 'GET', '/lecturers/export');
  await admin.refused(403, 'GET', '/lecturers/export');
  await admin.refused(403, 'GET', '/plans/export');
  await people.students[0]!.client.refused(403, 'GET', `/plans/${id}/results/export`);
});

test('a student login is created with the profile, a free code and a temporary password', async () => {
  const created = await people.manager.post('/students', { studentCode: 'svnew1', fullName: 'Sinh Viên Mới', classId: people.classId });
  const profile = (await people.manager.get('/students?search=SVNEW1')).data[0];
  assert.equal(profile.id, created.id);
  assert.equal(profile.studentCode, 'SVNEW1');
  assert.equal(created.studentCode, 'SVNEW1');
  assert.equal(created.username, 'svnew1');
  assert.equal(profile.accountStatus, 'ACTIVE');
  const account = (await admin.get('/users?search=svnew1')).data[0];
  assert.equal(account.username, 'svnew1');
  assert.deepEqual(account.roles, ['STUDENT']);
  assert.equal(account.status, 'ACTIVE');
  await client().refused(401, 'POST', '/auth/login', { username: 'svnew1', password: 'anything' });
  const signedIn = await client().login('svnew1', created.temporaryPassword);
  await signedIn.refused(403, 'GET', '/students/me', undefined, 'PASSWORD_CHANGE_REQUIRED');
  await people.manager.refused(409, 'POST', '/students', { studentCode: 'SVNEW1', fullName: 'Trùng mã', classId: people.classId }, 'DUPLICATE');
  assert.equal((await people.manager.get('/students?search=SVNEW1')).meta.total, 1);
  const preview = await people.manager.get(`/students/next-code?classId=${people.classId}`);
  assert.match(preview.studentCode, /^SV\d{3}$/);
  assert.notEqual(preview.studentCode, 'SVNEW1');
  const generated = await people.manager.post('/students', { studentCode: preview.studentCode, fullName: 'Sinh Viên Mã Tự Cấp', classId: people.classId });
  assert.equal(generated.studentCode, preview.studentCode);
  assert.equal(generated.username, generated.studentCode.toLowerCase());
  const again = await people.manager.post('/students', { fullName: 'Sinh Viên Mã Khác', classId: people.classId });
  assert.match(again.studentCode, /^SV\d{3}$/);
  assert.notEqual(again.studentCode, generated.studentCode);
  await client().login(generated.username, generated.temporaryPassword);
  await admin.refused(403, 'GET', `/students/next-code?classId=${people.classId}`);
  await admin.refused(422, 'POST', '/users', { username: 'svbare', fullName: 'Không hồ sơ', roles: ['STUDENT'] });
  const extra = await admin.post('/users', { username: 'lanhdao3', fullName: 'Lãnh Đạo Ba', roles: ['LEADER'] });
  const leader = await server.firstVisit(admin, extra.id, 'lanhdao3');
  await leader.get('/students');
  await leader.refused(403, 'GET', `/students/next-code?classId=${people.classId}`);
  await leader.refused(403, 'POST', '/students', { studentCode: 'SVLD', fullName: 'Không được', classId: people.classId });
  await people.manager.refused(404, 'POST', '/students', { studentCode: 'SVNOCL', fullName: 'Không lớp', classId: '00000000-0000-7000-8000-000000000000' });
  await people.manager.refused(422, 'POST', '/students', { studentCode: 'SVFUT', fullName: 'Ngày tương lai', classId: people.classId, dateOfBirth: '2099-01-01' });
  const chief = await client().login('admin', 'admin');
  chief.role = 'SUPER_ADMIN';
  const byChief = await chief.post('/students', { studentCode: 'SVSA2', fullName: 'Sinh Viên Cấp Cao Hai', classId: people.classId });
  assert.equal((await chief.get('/students?search=SVSA2')).data[0].id, byChief.id);
  await admin.refused(422, 'POST', `/users/${created.id}/activate`);
});

test('a lecturer or mentor login is created with the profile, a free code and a temporary password', async () => {
  const lecturer = await people.manager.post('/lecturers', { lecturerCode: 'gvnew1', academicTitle: 'ThS.', fullName: 'Giảng Viên Mới' });
  const lecturerRow = (await people.manager.get('/lecturers?search=GVNEW1')).data[0];
  assert.equal(lecturerRow.id, lecturer.id);
  assert.equal(lecturerRow.lecturerCode, 'GVNEW1');
  assert.equal(lecturer.lecturerCode, 'GVNEW1');
  assert.equal(lecturer.username, 'gvnew1');
  assert.equal(lecturerRow.accountStatus, 'ACTIVE');
  await client().refused(401, 'POST', '/auth/login', { username: 'gvnew1', password: 'anything' });
  const lecturerIn = await client().login('gvnew1', lecturer.temporaryPassword);
  await lecturerIn.refused(403, 'GET', '/profile', undefined, 'PASSWORD_CHANGE_REQUIRED');
  await people.manager.refused(409, 'POST', '/lecturers', { lecturerCode: 'GVNEW1', fullName: 'Trùng mã' }, 'DUPLICATE');
  const lecturerPreview = await people.manager.get('/lecturers/next-code');
  assert.match(lecturerPreview.lecturerCode, /^GV\d{2}$/);
  assert.notEqual(lecturerPreview.lecturerCode, 'GVNEW1');
  const generatedLecturer = await people.manager.post('/lecturers', { lecturerCode: lecturerPreview.lecturerCode, fullName: 'Giảng Viên Mã Tự Cấp' });
  assert.equal(generatedLecturer.lecturerCode, lecturerPreview.lecturerCode);
  assert.equal(generatedLecturer.username, generatedLecturer.lecturerCode.toLowerCase());
  const anotherLecturer = await people.manager.post('/lecturers', { fullName: 'Giảng Viên Mã Khác' });
  assert.match(anotherLecturer.lecturerCode, /^GV\d{2}$/);
  assert.notEqual(anotherLecturer.lecturerCode, generatedLecturer.lecturerCode);
  await client().login(generatedLecturer.username, generatedLecturer.temporaryPassword);
  await admin.refused(403, 'GET', '/lecturers/next-code');
  await admin.refused(422, 'POST', `/users/${lecturer.id}/activate`);

  const mentor = await people.manager.post('/mentors', { username: 'hdnew1', fullName: 'Giáo Viên Cơ Sở Mới', hostSchoolId: people.schools[0] });
  const mentorAccount = (await admin.get('/users?search=hdnew1')).data[0];
  assert.equal(mentorAccount.id, mentor.id);
  assert.equal(mentor.username, 'hdnew1');
  assert.equal(mentorAccount.status, 'ACTIVE');
  await client().refused(401, 'POST', '/auth/login', { username: 'hdnew1', password: 'anything' });
  const mentorIn = await client().login('hdnew1', mentor.temporaryPassword);
  await mentorIn.refused(403, 'GET', '/profile', undefined, 'PASSWORD_CHANGE_REQUIRED');
  await people.manager.refused(409, 'POST', '/mentors', { username: 'hdnew1', fullName: 'Trùng tên', hostSchoolId: people.schools[0] }, 'DUPLICATE');
  const mentorPreview = await people.manager.get('/mentors/next-code');
  assert.match(mentorPreview.username, /^coso\d$/);
  assert.notEqual(mentorPreview.username, 'hdnew1');
  const generatedMentor = await people.manager.post('/mentors', { username: mentorPreview.username, fullName: 'Giáo Viên Cơ Sở Mã Tự Cấp', hostSchoolId: people.schools[1] });
  assert.equal(generatedMentor.username, mentorPreview.username);
  const anotherMentor = await people.manager.post('/mentors', { fullName: 'Giáo Viên Cơ Sở Mã Khác', hostSchoolId: people.schools[0] });
  assert.match(anotherMentor.username, /^coso\d$/);
  assert.notEqual(anotherMentor.username, generatedMentor.username);
  await client().login(generatedMentor.username, generatedMentor.temporaryPassword);
  await admin.refused(403, 'GET', '/mentors/next-code');
  await admin.refused(422, 'POST', `/users/${mentor.id}/activate`);

  const extra = await admin.post('/users', { username: 'lanhdao4', fullName: 'Lãnh Đạo Bốn', roles: ['LEADER'] });
  const leader = await server.firstVisit(admin, extra.id, 'lanhdao4');
  await leader.refused(403, 'GET', '/lecturers/next-code');
  await leader.refused(403, 'GET', '/mentors/next-code');
  await leader.refused(403, 'POST', '/lecturers', { lecturerCode: 'GVLD', fullName: 'Không được' });
  await leader.refused(403, 'POST', '/mentors', { username: 'hdld', fullName: 'Không được', hostSchoolId: people.schools[0] });
});

test('a super administrator sees every function and an edit changes who may call it', async () => {
  const chief = await client().login('admin', 'admin');
  chief.role = 'SUPER_ADMIN';
  await chief.get('/plans');
  await chief.get('/users');
  await chief.get('/students');
  await chief.get('/classes');
  const created = await chief.post('/students', { studentCode: 'SVSA1', fullName: 'Sinh Viên Cấp Cao', classId: people.classId });
  assert.ok(created.id);
  const plan = await chief.post('/plans', { code: 'KTSA1', name: 'Kiến tập cấp cao', academicYearId: people.academicYearId, startDate: dayFromNow(-10), endDate: dayFromNow(60) });
  assert.ok(plan.id);
  const school = await chief.get(`/host-schools/${people.schools[0]}`);
  await chief.patch(`/host-schools/${people.schools[0]}`, { code: school.code, name: school.name, address: school.address });
  await chief.get(`/plans/${plan.id}/evaluations`);
  await admin.refused(403, 'POST', '/students', { studentCode: 'SVADM', fullName: 'Không được', classId: people.classId });
  await admin.refused(403, 'GET', '/plans');
  await admin.refused(403, 'GET', '/role-permissions');
  const matrix = await chief.get('/role-permissions');
  const student = people.students[0]!.client;
  const grants = matrix.grants.filter((row: { role: string; code: string }) => !(row.role === 'STUDENT' && row.code === 'evidence.submit'));
  try {
    await chief.put('/role-permissions', { grants });
    await student.refused(403, 'POST', `/enrollments/${id}/requirements/${id}/submissions`, {});
  } finally {
    await chief.put('/role-permissions', { grants: matrix.grants });
  }
});

test('errors follow the language of the request and never show internals', async () => {
  const person = client();
  person.lang = 'en';
  assert.equal(await person.refused(400, 'POST', '/auth/login', { username: '', password: 'x' }), 'Please enter the email or username.');
  assert.equal((await people.manager.call('GET', '/plans/khong-phai-id')).status, 404);
  assert.equal((await admin.call('GET', '/khong-co')).status, 404);
  assert.equal((await admin.call('GET', '/users?pageSize=100000')).status, 400);
});
