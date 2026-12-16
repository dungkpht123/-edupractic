// Who hears about a change.
import type { InternshipGroup } from '../generated/prisma/client.ts';
import type { Role } from '../generated/prisma/enums.ts';
import type { Db } from './prisma.service.ts';
import { notWithdrawn } from './rows.ts';

export const usersWithRole = async (db: Db, role: Role) => (await db.userRole.findMany({ where: { role } })).map((row) => row.userId);

/** Everyone assigned to the plan. */
export async function participants(db: Db, planId: string) {
  const students = await db.enrollment.findMany({ where: { planId, status: 'CONFIRMED' }, select: { studentId: true } });
  const groups = await db.internshipGroup.findMany({ where: { planId }, select: { lecturerId: true, mentorId: true } });
  return [...students.map((e) => e.studentId), ...groups.flatMap((g) => [g.lecturerId, g.mentorId])];
}

/** The students of a group and both supervisors. */
export async function groupPeople(db: Db, { id, lecturerId, mentorId }: Pick<InternshipGroup, 'id' | 'lecturerId' | 'mentorId'>) {
  const students = await db.enrollment.findMany({ where: { groupId: id, ...notWithdrawn }, select: { studentId: true } });
  return [...students.map((e) => e.studentId), lecturerId, mentorId];
}
