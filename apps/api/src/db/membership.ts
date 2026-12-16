import type { Db } from './prisma.service.ts';

/** Closes the open stay, then opens `groupId` when the student is placed in a group. */
export async function recordStay(tx: Db, enrollmentId: string, groupId: string | null, at: Date) {
  await tx.groupMembership.updateMany({ where: { enrollmentId, leftAt: null }, data: { leftAt: at } });
  if (groupId) await tx.groupMembership.create({ data: { enrollmentId, groupId, joinedAt: at } });
}
