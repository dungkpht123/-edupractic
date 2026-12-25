// Who may see which rows. Rule codes (BR-xx) refer to docs/01-phan-tich-nghiep-vu.md.
import { acts, context, currentUser } from '../common/context.ts';
import { found, rule } from '../common/errors.ts';
import { t } from '../common/i18n.ts';
import { planStatusLabel } from '../common/labels.ts';
import { Prisma } from '../generated/prisma/client.ts';
import type { PlanStatus, SupervisorKind } from '../generated/prisma/enums.ts';
import type { Db } from './prisma.service.ts';

/** Plans that lecturers, mentors and students can see. */
const visible: PlanStatus[] = ['PUBLISHED', 'CLOSED'];
/** Plans whose groups, schedule and receptions can be changed. */
export const working: PlanStatus[] = ['APPROVED', 'PUBLISHED'];
export const openPlans: PlanStatus[] = ['DRAFT', ...working];

export const isOffice = () => acts('MANAGER', 'LEADER') || context().role === 'SUPER_ADMIN';

export function groupScope(): Prisma.InternshipGroupWhereInput {
  if (isOffice()) return {};
  const { id } = currentUser();
  const plan = { status: { in: visible } };
  if (acts('LECTURER')) return { plan, lecturerId: id };
  if (acts('MENTOR')) return { plan, mentorId: id };
  if (acts('STUDENT')) return { plan, enrollments: { some: { studentId: id, status: { not: 'WITHDRAWN' } } } };
  return { id: { in: [] } };
}
/** Schools that take students. Everyone but the office sees the schools of their own groups. */
export const schoolScope = (): Prisma.PlanHostSchoolWhereInput =>
  ({ status: 'CONFIRMED', ...(isOffice() ? {} : { delegations: { some: { groups: { some: groupScope() } } } }) });
export function enrollmentScope(): Prisma.EnrollmentWhereInput {
  if (isOffice()) return {};
  if (acts('STUDENT')) return { studentId: currentUser().id, plan: { status: { in: visible } } };
  return { group: groupScope() };
}
export function planScope(): Prisma.InternshipPlanWhereInput {
  if (isOffice()) return {};
  if (acts('STUDENT')) return { status: { in: visible }, enrollments: { some: { studentId: currentUser().id } } };
  return { groups: { some: groupScope() } };
}

// Reading one row in scope. Out of scope looks the same as missing, so nothing leaks.
export const getPlan = async (db: Db, id: string) => found(await db.internshipPlan.findFirst({ where: { AND: [{ id }, planScope()] } }));
export const getGroup = async (db: Db, id: string) =>
  found(await db.internshipGroup.findFirst({ where: { AND: [{ id }, groupScope()] }, include: { delegation: true } }));
export const getEnrollment = async (db: Db, id: string) =>
  found(await db.enrollment.findFirst({ where: { AND: [{ id }, enrollmentScope()] }, include: { plan: true, group: true, student: { select: { user: { select: { fullName: true } } } } } }));
export const getActivity = async (db: Db, id: string) =>
  found(await db.activity.findFirst({ where: { id, group: groupScope() }, include: { group: { include: { plan: true } } } }));

export function requireStatus(plan: { status: PlanStatus }, allowed: PlanStatus[]) {
  if (!allowed.includes(plan.status)) {
    rule(t('Không thực hiện được khi kế hoạch ở trạng thái: {status}.', { status: planStatusLabel(plan.status) }), 'PLAN_LOCKED');
  }
}

// Locks. Every write checks the plan under a lock, so the plan cannot close or change status half way.
export async function lockPlan(tx: Db, id: string, allowed: PlanStatus[], mode: 'SHARE' | 'UPDATE' = 'SHARE') {
  await tx.$queryRaw`SELECT id FROM internship_plans WHERE id = ${id}::uuid ${mode === 'UPDATE' ? Prisma.sql`FOR UPDATE` : Prisma.sql`FOR SHARE`}`;
  const plan = await getPlan(tx, id);
  requireStatus(plan, allowed);
  return plan;
}
/** Sorted, so two requests that lock the same rows wait for each other instead of blocking each other for good. */
export async function lockEnrollments(tx: Db, ids: string[]) {
  if (ids.length) await tx.$queryRaw`SELECT id FROM enrollments WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
}

/** Which side the current user supervises. Super Admin may choose either side; everyone else keeps their own. */
export const supervisorKind = (requested?: SupervisorKind | null): SupervisorKind =>
  context().role === 'SUPER_ADMIN' && requested ? requested : acts('MENTOR') ? 'MENTOR' : 'LECTURER';
/** BR-14: the group's own supervisor of that side. Super Admin may act for either side. */
export const supervises = (group: { lecturerId: string | null; mentorId: string | null } | null, kind: SupervisorKind) =>
  context().role === 'SUPER_ADMIN' || (!!group && acts(kind) && currentUser().id === (kind === 'LECTURER' ? group.lecturerId : group.mentorId));
