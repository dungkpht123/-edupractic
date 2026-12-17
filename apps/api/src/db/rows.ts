// Shapes of related rows that several modules return, with the states derived from the current time.
import type { ActivityDisplay, EnrollmentDisplay, EnrollmentRow, GroupRow, Ref } from '@edupractic/contract';
import { dayOf, today } from '../common/format.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import type { ActivityStatus, EnrollmentStatus, PlanStatus } from '../generated/prisma/enums.ts';

// People ---------------------------------------------------------------------
export const person = { select: { id: true, fullName: true, lecturerProfile: { select: { academicTitle: true } } } } satisfies Prisma.UserDefaultArgs;
export type Person = Prisma.UserGetPayload<typeof person>;
export const personName = ({ fullName, lecturerProfile }: Person) => (lecturerProfile?.academicTitle ? `${lecturerProfile.academicTitle} ${fullName}` : fullName);
export const nameOrNull = (who: Person | null | undefined) => (who ? personName(who) : null);
export const refOrNull = (who: Person | null): Ref | null => (who ? { id: who.id, name: personName(who) } : null);

// Enrollments ----------------------------------------------------------------
/** Students who take part: confirmed or finished, not waiting and not withdrawn. */
export const activeStatuses: EnrollmentStatus[] = ['CONFIRMED', 'COMPLETED', 'NOT_COMPLETED'];
export const active = { status: { in: activeStatuses } };
export const notWithdrawn = { status: { not: 'WITHDRAWN' } } satisfies Prisma.EnrollmentWhereInput;

interface DisplaySource { status: EnrollmentStatus; groupId: string | null; plan: { status: PlanStatus; startDate: Date; endDate: Date } }
export function enrollmentDisplay({ status, groupId, plan }: DisplaySource): EnrollmentDisplay {
  if (status !== 'CONFIRMED' || !groupId) return status;
  const now = today();
  return plan.status === 'PUBLISHED' && now >= plan.startDate && now <= plan.endDate ? 'ONGOING' : 'CONFIRMED';
}

/** Who the student is. Enough for the lists about evidence, feedback and scores. */
export const studentIdentity = {
  student: { select: { studentCode: true, user: { select: { fullName: true } } } }, group: { select: { name: true } },
} satisfies Prisma.EnrollmentInclude;
export const identityRow = (e: Prisma.EnrollmentGetPayload<{ include: typeof studentIdentity }>) => ({
  enrollmentId: e.id, studentCode: e.student.studentCode, fullName: e.student.user.fullName, groupName: e.group?.name ?? null,
});

const hostSchool = { select: { hostSchool: { select: { name: true } } } } satisfies Prisma.PlanHostSchoolDefaultArgs;
export const enrollmentInclude = {
  plan: true,
  student: { include: { user: true, studentClass: { include: { major: true } } } },
  group: { include: { delegation: { include: { planHostSchool: hostSchool } } } },
} satisfies Prisma.EnrollmentInclude;
export const enrollmentRow = (e: Prisma.EnrollmentGetPayload<{ include: typeof enrollmentInclude }>): EnrollmentRow => ({
  id: e.id, planId: e.planId, planName: e.plan.name, studentId: e.studentId, studentCode: e.student.studentCode, fullName: e.student.user.fullName,
  className: e.student.studentClass.name, cohort: e.student.studentClass.cohort, majorName: e.student.studentClass.major.name, groupId: e.groupId,
  groupName: e.group?.name ?? null,
  hostSchoolName: e.group?.delegation.planHostSchool.hostSchool.name ?? null, status: e.status, display: enrollmentDisplay(e),
});

// Groups ---------------------------------------------------------------------
export const groupInclude = {
  delegation: { include: { planHostSchool: hostSchool } },
  lecturer: { select: { user: person } },
  mentor: { select: { user: person } },
  _count: { select: { enrollments: { where: notWithdrawn } } },
} satisfies Prisma.InternshipGroupInclude;
export const groupRow = (g: Prisma.InternshipGroupGetPayload<{ include: typeof groupInclude }>): GroupRow => ({
  id: g.id, planId: g.planId, name: g.name, delegationId: g.delegationId, delegationCode: g.delegation.code, hostSchoolId: g.delegation.hostSchoolId,
  hostSchoolName: g.delegation.planHostSchool.hostSchool.name, studentCount: g._count.enrollments, lecturerId: g.lecturerId,
  lecturerName: nameOrNull(g.lecturer?.user), mentorId: g.mentorId, mentorName: nameOrNull(g.mentor?.user),
});

// Activities -----------------------------------------------------------------
export function activityDisplay({ status, startAt, endAt }: { status: ActivityStatus; startAt: Date; endAt: Date }): ActivityDisplay {
  if (status !== 'PLANNED') return status;
  const currentDay = dayOf(new Date());
  if (currentDay < dayOf(startAt)) return 'UPCOMING';
  if (currentDay > dayOf(endAt)) return 'OVERDUE';
  return 'ONGOING';
}
/** Whoever joins the group after this moment was not part of the activity. An activity may also be entered after it took place. */
export const rosterClosesAt = ({ endAt, createdAt }: { endAt: Date; createdAt: Date }) => (createdAt > endAt ? createdAt : endAt);
/** The stay covered the moment the roster closed. Leaving at that exact moment is already out. */
export const stayedUntil = (joinedAt: Date, leftAt: Date | null, at: Date) =>
  joinedAt.getTime() <= at.getTime() && (leftAt === null || leftAt.getTime() > at.getTime());
