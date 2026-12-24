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

/** Letter grades on the 10-point scale, best first, and their points on the 4-point scale. The same for every plan, next to the grade levels a plan sets itself. */
export const letterScale = [
  { label: 'A+', minScore: 9, point: 4 }, { label: 'A', minScore: 8.5, point: 4 }, { label: 'B+', minScore: 8, point: 3.5 }, { label: 'B', minScore: 7, point: 3 }, { label: 'C+', minScore: 6.5, point: 2.5 },
  { label: 'C', minScore: 5.5, point: 2 }, { label: 'D+', minScore: 5, point: 1.5 }, { label: 'D', minScore: 4, point: 1 }, { label: 'F', minScore: 0, point: 0 },
];
export function letterFor(score: number): { letter: string; point: number } {
  const { label, point } = gradeFor(score, letterScale)!;
  return { letter: label, point };
}
