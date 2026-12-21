import { randomInt } from 'node:crypto';
import { rule } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';
import type { Db } from '../../db/prisma.service.ts';
import type { PrismaClient } from '../../generated/prisma/client.ts';

type Classroom = { id: string; code: string; name: string; major: { code: string } };
type Pattern = { prefix: string; width: number };

const trailing = /^(.*\D)(\d+)$/;

function parts(code: string): Pattern | null {
  const match = trailing.exec(code);
  return match ? { prefix: match[1]!, width: match[2]!.length } : null;
}

/** The most common prefix and digit width among codes that already exist. */
function patternOf(codes: string[]): Pattern | null {
  const counts = new Map<string, Pattern & { count: number }>();
  for (const code of codes) {
    const part = parts(code);
    if (!part || part.width > 6 || part.prefix.length + part.width > 20) continue;
    const key = `${part.prefix}:${part.width}`;
    const current = counts.get(key) ?? { ...part, count: 0 };
    current.count += 1;
    counts.set(key, current);
  }
  return [...counts.values()].sort((left, right) => right.count - left.count)[0] ?? null;
}

/** Used when the class has no student yet: cohort from the class name, then the last six digits of the major. */
function patternFromClass(classroom: Classroom): Pattern {
  const cohort = classroom.name.match(/^(\d{2}A)\b/)?.[1] ?? classroom.code.match(/^(\d{2}A)/)?.[1];
  const digits = classroom.major.code.replace(/\D/g, '');
  const major = digits.length >= 6 ? digits.slice(-6) : digits;
  if (cohort && major) return { prefix: `${cohort}${major}`, width: 3 };
  return { prefix: 'SV', width: 3 };
}

/** A free code with the same structure as the codes already stored for this class. */
export async function allocateStudentCode(tx: PrismaClient | Db, classroom: Classroom): Promise<string> {
  const [profiles, users] = await Promise.all([
    tx.studentProfile.findMany({ select: { studentCode: true, classId: true } }),
    tx.user.findMany({ select: { username: true } }),
  ]);
  const taken = new Set([...profiles.map((row) => row.studentCode), ...users.map((row) => row.username.toUpperCase())]);
  const pattern = patternOf(profiles.filter((row) => row.classId === classroom.id).map((row) => row.studentCode)) ?? patternFromClass(classroom);
  const limit = 10 ** pattern.width;
  for (let attempt = 0; attempt < 80; attempt++) {
    const code = `${pattern.prefix}${String(randomInt(limit)).padStart(pattern.width, '0')}`;
    if (code.length <= 20 && !taken.has(code)) return code;
  }
  return rule(t('Không cấp được mã sinh viên mới. Vui lòng thử lại.'));
}
