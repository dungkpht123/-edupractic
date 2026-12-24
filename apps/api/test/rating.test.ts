// Every role can rate the website. The rating goes to the super administrator.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startServer } from './server.ts';
import { createPeople } from './world.ts';

const server = await startServer('rating');
const { admin } = server;
const people = await createPeople(server);
const siteCriteria = ['LOOK', 'LAYOUT', 'EASE', 'FIT', 'CLEAR', 'FLOW', 'SPEED', 'STABLE', 'ACCURATE', 'TIME', 'EFFECT', 'REUSE'] as const;
const scoresOf = (stars: number) => siteCriteria.map((criterion) => ({ criterion, stars }));

test('every role scores every criterion, and the rating reaches the super administrator', async () => {
  const raters = [admin, people.manager, people.leader, people.lecturers[0]!.client, people.mentors[0]!.client, people.students[0]!.client];
  for (const [index, person] of raters.entries()) {
    const stars = (index % 5) + 1;
    const saved = await person.put('/site-ratings/mine', { stars, scores: scoresOf(stars), comment: stars <= 3 ? 'Cần rõ hơn' : 'Vẫn góp ý được' });
    assert.equal(saved.average, stars);
    assert.equal(saved.stars, stars);
    assert.equal(saved.scores.length, siteCriteria.length);
    assert.equal(saved.comment, stars <= 3 ? 'Cần rõ hơn' : 'Vẫn góp ý được');
    assert.equal((await person.get('/site-ratings/mine')).rating.stars, stars);
  }

  const student = people.students[0]!.client;
  const mixed = await student.put('/site-ratings/mine', {
    stars: 4,
    scores: siteCriteria.map((criterion, index) => ({ criterion, stars: index < 3 ? 2 : 4 })),
    comment: 'Còn chậm',
  });
  assert.equal(mixed.average, 3.5);
  assert.equal(mixed.stars, 4);
  assert.equal(mixed.comment, 'Còn chậm');
  await student.refused(422, 'PUT', '/site-ratings/mine', { stars: 5, scores: [{ criterion: 'LOOK', stars: 5 }] });
  await student.refused(400, 'PUT', '/site-ratings/mine', { stars: 6, scores: scoresOf(5) });
  await student.refused(400, 'PUT', '/site-ratings/mine', { scores: scoresOf(5) });
  await student.refused(403, 'GET', '/site-ratings');
  await student.refused(403, 'GET', '/site-ratings/export');
  await people.manager.refused(403, 'GET', '/site-ratings');
  await people.manager.refused(403, 'GET', '/site-ratings/export');
  await people.leader.refused(403, 'GET', '/site-ratings');

  const list = await admin.get('/site-ratings');
  assert.equal(list.summary.count, raters.length);
  assert.equal(list.data.length, raters.length);
  assert.equal(list.summary.criteria.length, siteCriteria.length);
  assert.equal(list.summary.stars.reduce((sum: number, count: number) => sum + count, 0), raters.length);
  assert.ok(list.summary.satisfaction != null);
  // The charts: one rating per role, and the scores of a criterion add up to the ratings.
  assert.deepEqual(
    list.summary.roles.map((row: { role: string; count: number }) => `${row.role}:${row.count}`).sort(),
    ['ADMIN:1', 'LEADER:1', 'LECTURER:1', 'MANAGER:1', 'MENTOR:1', 'STUDENT:1'],
  );
  const criterion = (name: string) => list.summary.criteria.find((row: { criterion: string }) => row.criterion === name);
  assert.deepEqual(criterion('LOOK').stars, [1, 2, 1, 1, 1]);
  assert.deepEqual(criterion('REUSE').stars, [1, 1, 1, 2, 1]);
  assert.equal(list.summary.comments, raters.length);
  assert.ok(list.data.every((row: { fullName: string; scores: unknown[] }) => row.fullName && row.scores.length === siteCriteria.length));

  const students = await admin.get('/site-ratings?role=STUDENT');
  assert.equal(students.summary.count, 1);
  // The seeded admin is also a super administrator, so that account counts on neither side. The filter changes nothing.
  const participationOf = ({ participation: { roles, ...all } }: any) => ({ ...all, roles: roles.map((row: any) => `${row.role}:${row.rated}/${row.total}`).sort() });
  const participation = {
    rated: raters.length - 1, total: (await server.db.user.count()) - 1,
    roles: ['LEADER:1/1', 'LECTURER:1/2', 'MANAGER:1/1', 'MENTOR:1/2', 'STUDENT:1/3'],
  };
  assert.deepEqual(participationOf(list), participation);
  assert.deepEqual(participationOf(students), participation);
  assert.equal(students.data[0].role, 'STUDENT');
  assert.deepEqual(students.summary.roles, [{ role: 'STUDENT', count: 1, average: 4 }]);
  assert.equal(students.data[0].stars, 4);

  const file = await admin.get('/site-ratings/export?role=STUDENT');
  assert.equal(file.subarray(0, 2).toString(), 'PK');

  const chief = server.client();
  await chief.login('admin', 'admin');
  chief.role = 'SUPER_ADMIN';
  assert.equal((await chief.get('/site-ratings')).summary.count, raters.length);
  const ratingMail = async () => (await chief.get('/notifications/inbox?pageSize=100')).data
    .filter((row: { title: string }) => row.title === 'Có đánh giá & góp ý mới');
  // The student rated twice, but an edit does not notify again.
  const { fullName } = students.data[0];
  assert.equal((await ratingMail()).filter((row: { content: string }) => row.content.includes(fullName)).length, 1);

  // A double click sends two first ratings at the same time.
  const before = (await ratingMail()).length;
  const second = people.students[1]!.client;
  const body = { stars: 5, scores: scoresOf(5), comment: '' };
  await Promise.all([second.put('/site-ratings/mine', body), second.put('/site-ratings/mine', body)]);
  assert.equal((await ratingMail()).length, before + 1);
});
