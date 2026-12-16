// Scores are handled in whole hundredths, so there is no floating point drift.
const toCents = (value: number) => Math.round(value * 100);
/** Integer division, rounding half up. */
const divide = (a: number, b: number) => Math.floor((2 * a + b) / (2 * b));

/** One side, on a 0-10 scale with two decimals. */
export function sideScore(scores: number[], maxScores: number[]): number {
  const sum = scores.reduce((total, score) => total + toCents(score), 0);
  const max = maxScores.reduce((total, score) => total + toCents(score), 0);
  return max === 0 ? 0 : divide(1000 * sum, max) / 100;
}

export function finalScore(lecturer: number | null, mentor: number | null, lecturerWeight: number, mentorWeight: number): number {
  const total = toCents(lecturer ?? 0) * lecturerWeight + toCents(mentor ?? 0) * mentorWeight;
  return divide(total, 100) / 100;
}

/** The level with the highest floor the score reaches. */
export function gradeFor<T extends { minScore: number }>(score: number, levels: T[]): T | undefined {
  return [...levels].sort((a, b) => b.minScore - a.minScore).find((level) => score >= level.minScore);
}
