import { randomInt } from 'node:crypto';
import { rule } from '../../common/errors.ts';
import { type Label, t } from '../../common/i18n.ts';
import type { Db } from '../../db/prisma.service.ts';
import type { PrismaClient } from '../../generated/prisma/client.ts';

type Pattern = { prefix: string; width: number };

const trailing = /^(.*\D)(\d+)$/;

function parts(code: string): Pattern | null {
  const match = trailing.exec(code);
  return match ? { prefix: match[1]!, width: match[2]!.length } : null;
}

/** The most common prefix and digit width among codes that already exist. */
function patternOf(codes: string[], maxLength: number): Pattern | null {
  const counts = new Map<string, Pattern & { count: number }>();
  for (const code of codes) {
    const part = parts(code);
    if (!part || part.width > 6 || part.prefix.length + part.width > maxLength) continue;
    const key = `${part.prefix}:${part.width}`;
    const current = counts.get(key) ?? { ...part, count: 0 };
    current.count += 1;
    counts.set(key, current);
  }
  return [...counts.values()].sort((left, right) => right.count - left.count)[0] ?? null;
}

async function allocateFromCodes(
  tx: PrismaClient | Db, codes: string[], fallback: Pattern, maxLength: number, failMessage: Label,
): Promise<string> {
  const users = await tx.user.findMany({ select: { username: true } });
  const taken = new Set([...codes.map((code) => code.toUpperCase()), ...users.map((row) => row.username.toUpperCase())]);
  const pattern = patternOf(codes, maxLength) ?? fallback;
  const limit = 10 ** pattern.width;
  for (let attempt = 0; attempt < 80; attempt++) {
    const code = `${pattern.prefix}${String(randomInt(limit)).padStart(pattern.width, '0')}`;
    if (code.length >= 3 && code.length <= maxLength && !taken.has(code.toUpperCase())) return code;
  }
  return rule(t(failMessage));
}

/** A free lecturer code with the same structure as the codes already stored. */
export async function allocateLecturerCode(tx: PrismaClient | Db): Promise<string> {
  const profiles = await tx.lecturerProfile.findMany({ select: { lecturerCode: true } });
  return allocateFromCodes(
    tx, profiles.map((row) => row.lecturerCode), { prefix: 'GVKT', width: 2 }, 20,
    'Không cấp được mã giảng viên mới. Vui lòng thử lại.',
  );
}

/** A free mentor username with the same structure as the usernames already stored. */
export async function allocateMentorUsername(tx: PrismaClient | Db): Promise<string> {
  const mentors = await tx.mentorProfile.findMany({ select: { user: { select: { username: true } } } });
  const username = await allocateFromCodes(
    tx, mentors.map((row) => row.user.username), { prefix: 'demo.hd', width: 2 }, 50,
    'Không cấp được tên đăng nhập mới. Vui lòng thử lại.',
  );
  return username.toLowerCase();
}
