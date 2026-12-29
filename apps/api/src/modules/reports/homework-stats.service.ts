import { Injectable } from '@nestjs/common';
import type { HomeworkState, HomeworkStatRow, HomeworkStats } from '@edupractic/contract';
import { currentUser } from '../../common/context.ts';
import { today } from '../../common/format.ts';
import { countBy, page } from '../../common/list.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { active } from '../../db/rows.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { HomeworkStatsQuery } from './reports.dto.ts';

const studentOf = { id: true, studentId: true, student: { select: { studentCode: true, user: { select: { fullName: true } } } } } satisfies Prisma.EnrollmentSelect;

/** BR-43: who handed in everything over a year. Always the signed-in lecturer's own groups, whatever the role. */
@Injectable()
export class HomeworkStatsService {
  constructor(private readonly db: PrismaService) {}

  async read(query: HomeworkStatsQuery): Promise<HomeworkStats> {
    const own = { lecturerId: currentUser().id, plan: { status: { in: ['PUBLISHED' as const, 'CLOSED' as const] } } };
    const years = await this.db.academicYear.findMany({ where: { plans: { some: { groups: { some: own } } } }, orderBy: { startDate: 'desc' } });
    const now = today();
    const year = years.find((one) => one.id === query.academicYearId) ?? years.find((one) => one.startDate <= now && one.endDate >= now) ?? years[0];
    const rows = year ? await this.rows(year.id, own) : [];
    const listed = query.state ? rows.filter((row) => row.state === query.state) : rows;
    return {
      ...page(query, listed, (row) => [row.studentCode, row.fullName, row.groupNames]), academicYearId: year?.id ?? null,
      years: years.map(({ id, name }) => ({ id, name })), counts: countBy(rows, (row) => row.state),
    };
  }

  private async rows(academicYearId: string, own: { lecturerId: string; plan: { status: { in: ('PUBLISHED' | 'CLOSED')[] } } }): Promise<HomeworkStatRow[]> {
    const groups = await this.db.internshipGroup.findMany({
      where: { ...own, plan: { ...own.plan, academicYearId } }, orderBy: { name: 'asc' },
      select: {
        name: true,
        enrollments: { where: active, select: studentOf },
        activities: {
          where: { status: { not: 'CANCELLED' } },
          select: { homework: { select: { title: true, dueAt: true, submissions: { where: { status: { in: ['SUBMITTED', 'CONFIRMED'] }, enrollment: active }, select: { submittedAt: true, enrollment: { select: studentOf } } } } } },
        },
      },
    });
    const now = new Date();
    const students = new Map<string, HomeworkStatRow>();
    for (const { name, enrollments, activities } of groups) {
      const homework = activities.flatMap((activity) => activity.homework);
      const memberIds = new Set(enrollments.map(({ id }) => id));
      // Whoever left the group keeps what they handed in here, and owes it nothing else.
      const left = new Map(homework.flatMap(({ submissions }) => submissions).filter(({ enrollment }) => !memberIds.has(enrollment.id)).map(({ enrollment }) => [enrollment.id, enrollment]));
      for (const { id, studentId, student } of [...enrollments, ...left.values()]) {
        const row = students.get(studentId) ?? {
          id: studentId, studentCode: student.studentCode, fullName: student.user.fullName, groupNames: '', given: 0, handedIn: 0, late: 0, missing: 0, missingTitles: [], pending: 0, state: 'NONE' as HomeworkState,
        };
        students.set(studentId, row);
        row.groupNames = row.groupNames ? `${row.groupNames}, ${name}` : name;
        for (const { title, dueAt, submissions } of homework) {
          const done = submissions.find((one) => one.enrollment.id === id);
          if (!done && !memberIds.has(id)) continue;
          row.given++;
          if (done) {
            row.handedIn++;
            if (done.submittedAt > dueAt) row.late++;
          } else if (dueAt < now) {
            row.missing++;
            row.missingTitles.push(title);
          } else row.pending++;
        }
        row.state = row.missing ? 'MISSING' : row.pending ? 'PENDING' : row.given ? 'COMPLETE' : 'NONE';
      }
    }
    return [...students.values()].sort((a, b) => b.missing - a.missing || a.studentCode.localeCompare(b.studentCode));
  }
}
