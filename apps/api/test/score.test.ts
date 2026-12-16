import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finalScore, gradeFor, sideScore } from '../src/common/score.ts';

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
