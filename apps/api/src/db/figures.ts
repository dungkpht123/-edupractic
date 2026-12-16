import type { Metric } from '@edupractic/contract';
import { t } from '../common/i18n.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import type { Db } from './prisma.service.ts';
import { active, notWithdrawn } from './rows.ts';

/** Students of one plan placed at each host school (BR-05). Withdrawn students free their place. */
export const placedAt = (db: Db, planId: string, hostSchoolId: string) =>
  db.enrollment.count({ where: { planId, ...notWithdrawn, group: { delegation: { hostSchoolId } } } });
export async function placedBySchool(db: Db, where: Prisma.InternshipGroupWhereInput): Promise<(planId: string, hostSchoolId: string) => number> {
  const groups = await db.internshipGroup.findMany({
    where, select: { planId: true, delegation: { select: { hostSchoolId: true } }, _count: { select: { enrollments: { where: notWithdrawn } } } },
  });
  const totals = new Map<string, number>();
  for (const { planId, delegation, _count } of groups) {
    const key = planId + delegation.hostSchoolId;
    totals.set(key, (totals.get(key) ?? 0) + _count.enrollments);
  }
  return (planId, hostSchoolId) => totals.get(planId + hostSchoolId) ?? 0;
}

export const missingEvidence = async (db: Db, planId: string, enrollmentId: string) => {
  const rows = await db.evidenceRequirement.findMany({
    where: { planId, isMandatory: true, submissions: { none: { enrollmentId, status: 'CONFIRMED' } } }, orderBy: { dueAt: 'asc' }, select: { title: true },
  });
  return rows.map((row) => row.title);
};

/** The progress figures of docs, section 1.7. Returns a function, so one read serves the plan and every group in it. */
export async function readFigures(db: Db, planId: string, enrollments: Prisma.EnrollmentWhereInput = {}, groups: Prisma.InternshipGroupWhereInput = {}) {
  const [required, students, activities, entries] = await Promise.all([
    db.evidenceRequirement.count({ where: { planId, isMandatory: true } }),
    db.enrollment.findMany({
      where: { AND: [{ planId, ...active }, enrollments] },
      select: {
        id: true, groupId: true, result: { select: { status: true } },
        student: { select: { dateOfBirth: true, gender: true, user: { select: { phone: true, email: true } } } },
        // A confirmed attempt is final, so there is at most one for each requirement.
        _count: { select: { submissions: { where: { status: 'CONFIRMED', requirement: { isMandatory: true } } } } },
      },
    }),
    db.activity.findMany({ where: { status: { not: 'CANCELLED' }, group: { AND: [{ planId }, groups] } }, select: { groupId: true, status: true } }),
    db.journalEntry.groupBy({
      by: ['enrollmentId', 'status'], where: { status: { not: 'DRAFT' }, enrollment: { AND: [{ planId, ...active }, enrollments] } }, _count: true,
    }),
  ]);

  return (groupIds?: string[]) => {
    const inGroups = (row: { groupId: string | null }) => !groupIds || (row.groupId !== null && groupIds.includes(row.groupId));
    const own = students.filter(inGroups);
    const planned = activities.filter(inGroups);
    const ownIds = new Set(own.map((e) => e.id));
    const handedIn = entries.filter((row) => ownIds.has(row.enrollmentId));
    const countOf = (rows: typeof entries) => rows.reduce((sum, row) => sum + row._count, 0);
    const metric = (key: string, label: string, done: number, total: number): Metric => ({ key, label, done, total });
    return {
      students: own.length,
      activities: metric('activities', t('Hoàn thành hoạt động theo kế hoạch'), planned.filter((a) => a.status === 'COMPLETED').length, planned.length),
      profiles: metric('profiles', t('Hồ sơ sinh viên đã cập nhật'),
        own.filter(({ student: s }) => s.user.phone && s.user.email && s.dateOfBirth && s.gender).length, own.length),
      journals: metric('journals', t('Nhật ký đã được xác nhận'), countOf(handedIn.filter((row) => row.status === 'CONFIRMED')), countOf(handedIn)),
      evidence: metric('evidence', t('Minh chứng đã được xác nhận'), own.reduce((sum, e) => sum + e._count.submissions, 0), own.length * required),
      results: metric('results', t('Kết quả đánh giá đã tổng hợp'), own.filter((e) => e.result).length, own.length),
    };
  };
}
