import { Injectable } from '@nestjs/common';
import type { EnrollmentDetail, EnrollmentRow, Paged } from '@edupractic/contract';
import { dayCell, statusCell } from '../../common/cells.ts';
import { acts } from '../../common/context.ts';
import { duplicate, found, notFound, rule, stateChanged } from '../../common/errors.ts';
import { activityCode, toDayOrNull } from '../../common/format.ts';
import { type StoredText, stored, t } from '../../common/i18n.ts';
import { countBy, matching, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { activityDisplay, enrollmentInclude, enrollmentRow, nameOrNull, person, rosterClosesAt, stayedUntil } from '../../db/rows.ts';
import { enrollmentScope, getEnrollment, getPlan, lockEnrollments, lockPlan, openPlans } from '../../db/scope.ts';
import type { EnrollDto, EnrollmentsExportQuery, EnrollmentsQuery } from './enrollments.dto.ts';

/** Students taking part in a plan. */
@Injectable()
export class EnrollmentsService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: EnrollmentsQuery): Promise<Paged<EnrollmentRow>> {
    const plan = await getPlan(this.db, planId);
    const records = await this.db.enrollment.findMany({
      where: { AND: [{ planId: plan.id }, enrollmentScope()] }, include: enrollmentInclude, orderBy: { student: { studentCode: 'asc' } },
    });
    const rows = records.map(enrollmentRow);
    const data = rows.filter((e) => (!query.status || e.display === query.status) && (!query.groupId || (e.groupId ?? 'none') === query.groupId));
    return { ...page(query, data, (e) => [e.studentCode, e.fullName, e.className, e.groupName, e.hostSchoolName]), counts: countBy(rows, (e) => e.display) };
  }

  async exportList(planId: string, query: EnrollmentsExportQuery) {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.enrollment.findMany({
      where: { AND: [{ planId: plan.id }, enrollmentScope()] }, include: enrollmentInclude, orderBy: { student: { studentCode: 'asc' } },
    });
    const visible = rows.filter((row) => {
      const display = enrollmentRow(row).display;
      return (!query.status || display === query.status) && (!query.groupId || (row.groupId ?? 'none') === query.groupId);
    });
    const mentor = acts('MENTOR');
    const shaped = visible.map((row) => ({
      id: row.id,
      studentCode: row.student.studentCode,
      fullName: row.student.user.fullName,
      className: row.student.studentClass.name,
      groupName: row.group?.name ?? '',
      hostSchoolName: row.group?.delegation.planHostSchool.hostSchool.name ?? '',
      phone: row.student.user.phone ?? '',
      email: mentor ? '' : (row.student.user.email ?? ''),
      dateOfBirth: mentor ? '' : (toDayOrNull(row.student.dateOfBirth) ?? ''),
      display: enrollmentRow(row).display,
    }));
    const picked = pickRows(query, matching(query, shaped, (row) => [row.studentCode, row.fullName, row.className, row.groupName, row.hostSchoolName]), (row) => row.id);
    const columns = [
      { header: 'Mã SV', kind: 'text' as const }, { header: 'Họ và tên' }, { header: 'Lớp' }, { header: 'Nhóm' }, { header: 'Cơ sở' }, { header: 'Điện thoại', kind: 'text' as const },
      ...(mentor ? [] : [{ header: 'Email', kind: 'text' as const }, { header: 'Ngày sinh', kind: 'text' as const }]),
      { header: 'Trạng thái' },
    ];
    return deliver(this.db, {
      title: `Ghi danh ${plan.code}`, kind: 'Ghi danh', fileName: 'Ghi-danh', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns, rows: picked.map((row) => [row.studentCode, row.fullName, row.className, row.groupName, row.hostSchoolName, row.phone, ...(mentor ? [] : [row.email, dayCell(row.dateOfBirth)]), statusCell('enrollment', row.display)]),
    });
  }

  async detail(id: string): Promise<EnrollmentDetail> {
    const enrollment = found(await this.db.enrollment.findFirst({ where: { AND: [{ id }, enrollmentScope()] }, include: enrollmentInclude }));
    const { student, groupId } = enrollment;
    const memberships = await this.db.groupMembership.findMany({ where: { enrollmentId: id } });
    const groupIds = [...new Set(memberships.map((stay) => stay.groupId))];
    const [group, activities] = await Promise.all([
      groupId ? this.db.internshipGroup.findUnique({ where: { id: groupId }, include: { lecturer: { select: { user: person } }, mentor: { select: { user: person } } } }) : null,
      this.db.activity.findMany({
        where: { OR: [...(groupIds.length ? [{ groupId: { in: groupIds } }] : []), { attendances: { some: { enrollmentId: id } } }] },
        include: { attendances: { where: { enrollmentId: id } } }, orderBy: { startAt: 'asc' },
      }),
    ]);
    const covered = (activity: { groupId: string; endAt: Date; createdAt: Date }) =>
      memberships.some((stay) => stay.groupId === activity.groupId && stayedUntil(stay.joinedAt, stay.leftAt, rosterClosesAt(activity)));
    return {
      ...enrollmentRow(enrollment), phone: student.user.phone,
      // Host schools get a short profile: no email address and no date of birth (docs, section 9.2).
      email: acts('MENTOR') ? null : student.user.email, dateOfBirth: acts('MENTOR') ? null : toDayOrNull(student.dateOfBirth),
      lecturerName: nameOrNull(group?.lecturer?.user), mentorName: nameOrNull(group?.mentor?.user), withdrawalReason: enrollment.withdrawalReason,
      attendance: activities.filter((a) => a.attendances.length || covered(a)).map((a) => ({
        activityId: a.id, code: activityCode(a.seq), title: a.title, startAt: a.startAt.toISOString(), display: activityDisplay(a), status: a.attendances[0]?.status ?? null,
      })),
    };
  }

  enroll(planId: string, { studentIds }: EnrollDto) {
    const ids = [...new Set(studentIds)];
    return this.db.write(async (tx) => {
      const plan = await lockPlan(tx, planId, openPlans);
      const students = await tx.studentProfile.findMany({ where: { userId: { in: ids } }, include: { user: true, enrollments: { where: { planId } } } });
      if (students.length < ids.length) notFound();
      const twice = students.find((s) => s.enrollments.length);
      if (twice) duplicate(t('{name} đã có trong đợt.', { name: twice.user.fullName }));
      await tx.enrollment.createMany({ data: ids.map((studentId) => ({ planId, studentId })) });
      await audit(tx, 'enrollment.add', stored('Ghi danh {count} sinh viên vào {name}', { count: ids.length, name: plan.name }), { planId, after: { studentIds: ids } });
    });
  }

  confirm(id: string) {
    return this.change(id, async (tx, { status }, name) => {
      if (status !== 'PENDING') stateChanged();
      await tx.enrollment.update({ where: { id }, data: { status: 'CONFIRMED' } });
      return ['enrollment.confirm', stored('Xác nhận {name} đủ điều kiện kiến tập', { name })];
    });
  }

  remove(id: string) {
    return this.change(id, async (tx, { status }, name) => {
      if (status !== 'PENDING') rule(t('Chỉ xóa được ghi danh đang chờ xác nhận. Hãy dùng thao tác Rút khỏi đợt.'));
      await tx.enrollment.delete({ where: { id } });
      return ['enrollment.delete', stored('Bỏ ghi danh {name}', { name })];
    });
  }

  withdraw(id: string, why: string) {
    return this.change(id, async (tx, { status }, name) => {
      if (status !== 'PENDING' && status !== 'CONFIRMED') stateChanged();
      // Not published: a published result has already moved the enrollment past CONFIRMED.
      await tx.enrollmentResult.deleteMany({ where: { enrollmentId: id } });
      await tx.enrollment.update({ where: { id }, data: { status: 'WITHDRAWN', withdrawalReason: why } });
      return ['enrollment.withdraw', stored('{name} rút khỏi đợt kiến tập', { name })];
    }, why);
  }

  private change(id: string, step: (tx: Db, enrollment: Awaited<ReturnType<typeof getEnrollment>>, name: string) => Promise<[action: string, text: StoredText]>, reason?: string) {
    return this.db.write(async (tx) => {
      const { planId } = await getEnrollment(tx, id);
      await lockPlan(tx, planId, openPlans);
      await lockEnrollments(tx, [id]);
      const enrollment = await getEnrollment(tx, id);
      const [action, text] = await step(tx, enrollment, enrollment.student.user.fullName);
      await audit(tx, action, text, { planId, entityId: id, reason });
    });
  }
}
