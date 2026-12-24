import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finalScore, gradeFor, letterFor, sideScore } from '../src/common/score.ts';

const levels = [{ minScore: 0, label: 'Chưa đạt' }, { minScore: 5, label: 'Đạt' }, { minScore: 8, label: 'Giỏi' }];

test('scores round half up and grade from the highest floor reached', () => {
  assert.equal(finalScore(8.33, 9, 40, 60), 8.73);
  assert.equal(finalScore(7.99, 8, 50, 50), 8);
  assert.equal(gradeFor(4.99, levels)?.label, 'Chưa đạt');
  assert.equal(gradeFor(5, levels)?.label, 'Đạt');
  assert.equal(finalScore(null, 8, 0, 100), 8);
  assert.equal(finalScore(8, null, 100, 0), 8);
  assert.equal(finalScore(0, 0, 40, 60), 0);
  assert.equal(sideScore([10, 20], [10, 20]), 10);
  assert.equal(finalScore(null, 9, 40, 60), 5.4);
  assert.equal(gradeFor(10, levels)?.label, 'Giỏi');
});

test('letter grades change exactly at their floors', () => {
  const letters = [10, 9, 8.99, 8.5, 8.49, 8, 7.99, 7, 6.99, 6.5, 6.49, 5.5, 5.49, 5, 4.99, 4, 3.99, 0].map((score) => letterFor(score).letter);
  assert.deepEqual(letters, ['A+', 'A+', 'A', 'A', 'B+', 'B+', 'B', 'B', 'C+', 'C+', 'C', 'C', 'D+', 'D+', 'D', 'D', 'F', 'F']);
  assert.deepEqual([9, 8.5, 8, 7, 6.5, 5.5, 5, 4, 3.99].map((score) => letterFor(score).point), [4, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0]);
});
