import type { MentorRow } from '@edupractic/contract';
import type { Prisma } from '../../generated/prisma/client.ts';

export const mentorInclude = { user: true, hostSchool: { select: { name: true } } } satisfies Prisma.MentorProfileInclude;
export const mentorRow = (m: Prisma.MentorProfileGetPayload<{ include: typeof mentorInclude }>): MentorRow => ({
  id: m.userId, fullName: m.user.fullName, position: m.position, hostSchoolId: m.hostSchoolId, hostSchoolName: m.hostSchool.name, email: m.user.email,
  phone: m.user.phone, accountStatus: m.user.status,
});
