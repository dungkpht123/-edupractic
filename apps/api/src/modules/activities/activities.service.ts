import { Injectable } from '@nestjs/common';
import type { ActivityRow, AttendanceRow, Items, Paged } from '@edupractic/contract';
import { statusCell, timeCell } from '../../common/cells.ts';
import { acts, currentUser } from '../../common/context.ts';
import { needReason } from '../../common/dto.ts';
import { fail, found, notFound, rule, stateChanged } from '../../common/errors.ts';
import { activityCode, dayOf, formatDate, formatTimeRange, toDay } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { ExportQuery } from '../../common/dto.ts';
import { countBy, matching, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit, notify } from '../../db/log.ts';
import { groupPeople } from '../../db/people.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { activityDisplay, notWithdrawn, rosterClosesAt, stayedUntil } from '../../db/rows.ts';
import { getActivity, getPlan, groupScope, lockPlan, supervises, working } from '../../db/scope.ts';
import type { Activity, InternshipGroup, InternshipPlan, Prisma } from '../../generated/prisma/client.ts';
import type { PlanStatus } from '../../generated/prisma/enums.ts';
import type { ActivitiesExportQuery, ActivitiesQuery, ActivityDto, AttendanceDto, CreateActivityDto } from './activities.dto.ts';

const owner = { select: { studentId: true } } satisfies Prisma.EnrollmentDefaultArgs;
const activityInclude = {
  group: { include: { memberships: { where: { enrollment: notWithdrawn }, select: { enrollmentId: true, joinedAt: true, leftAt: true, enrollment: owner } } } },
  attendances: { where: { enrollment: notWithdrawn }, select: { enrollmentId: true, status: true, enrollment: owner } },
  checkIns: { select: { enrollmentId: true, checkedInAt: true } },
  homework: {
    select: { givenBy: true, submissions: { where: { status: { in: ['SUBMITTED', 'CONFIRMED'] } }, select: { status: true, enrollment: { select: { studentId: true, status: true } } } } },
  },
} satisfies Prisma.ActivityInclude;
/** Students may check in from half an hour before the start until the end of that day. */
const CHECK_IN_EARLY_MS = 30 * 60_000;
const checkInIsOpen = ({ startAt, endAt }: { startAt: Date; endAt: Date }) => {
  const now = new Date();
  return now.getTime() >= startAt.getTime() - CHECK_IN_EARLY_MS && dayOf(now) <= dayOf(endAt);
};
/** Marked students and everyone whose stay covered the session, including a later move that was not marked. */
function rosterIds(a: Prisma.ActivityGetPayload<{ include: typeof activityInclude }>) {
  const at = rosterClosesAt(a);
  const ids = new Set(a.attendances.map((row) => row.enrollmentId));
  for (const stay of a.group.memberships) if (stayedUntil(stay.joinedAt, stay.leftAt, at)) ids.add(stay.enrollmentId);
  return ids;
}
/** The part of the signed-in student. Someone who joined the group later was not on the roster and has none. */
function ownPart(a: Prisma.ActivityGetPayload<{ include: typeof activityInclude }>, ids: Set<string>): ActivityRow['mine'] {
  if (!acts('STUDENT')) return null;
  const me = currentUser().id;
  const own = [...a.attendances, ...a.group.memberships].find((row) => row.enrollment.studentId === me && ids.has(row.enrollmentId));
  if (!own) return null;
  const status = a.attendances.find((row) => row.enrollmentId === own.enrollmentId)?.status ?? null;
  const checkedInAt = a.checkIns.find((row) => row.enrollmentId === own.enrollmentId)?.checkedInAt.toISOString() ?? null;
  return { status, checkedInAt, canCheckIn: !status && !checkedInAt && a.status !== 'CANCELLED' && checkInIsOpen(a) };
}
/** Work still to do: to hand in for a student, to review for the side that gave it. */
function homeworkPart(a: Prisma.ActivityGetPayload<{ include: typeof activityInclude }>): ActivityRow['homework'] {
  const { homework, group } = a;
  const me = currentUser().id;
  const open = acts('STUDENT')
    ? a.status === 'CANCELLED' ? 0 : homework.filter((h) => !h.submissions.some((s) => s.enrollment.studentId === me)).length
    : homework.filter((h) => acts('LECTURER', 'MENTOR') && supervises(group, h.givenBy))
      .flatMap((h) => h.submissions).filter((s) => s.status === 'SUBMITTED' && s.enrollment.status !== 'WITHDRAWN').length;
  return { total: homework.length, open };
}
const activityRow = (a: Prisma.ActivityGetPayload<{ include: typeof activityInclude }>): ActivityRow => {
  const ids = rosterIds(a);
  return {
    id: a.id, code: activityCode(a.seq), planId: a.group.planId, groupId: a.groupId, groupName: a.group.name, title: a.title, description: a.description,
    location: a.location, startAt: a.startAt.toISOString(), endAt: a.endAt.toISOString(), status: a.status, display: activityDisplay(a), cancelReason: a.cancelReason,
    attendanceDone: a.attendances.filter((row) => ids.has(row.enrollmentId)).length, attendanceTotal: ids.size, mine: ownPart(a, ids), homework: homeworkPart(a),
  };
};

/** BR-10. */
function checkTimes(plan: InternshipPlan, { startAt, endAt }: ActivityDto) {
  if (endAt <= startAt) rule(t('Giờ kết thúc phải sau giờ bắt đầu.'));
  if (dayOf(startAt) < toDay(plan.startDate) || dayOf(endAt) > toDay(plan.endDate)) {
    rule(t('Hoạt động phải nằm trong thời gian kiến tập ({startDate} – {endDate}).', { startDate: formatDate(plan.startDate), endDate: formatDate(plan.endDate) }));
  }
}
const others = async (tx: Db, group: InternshipGroup) => (await groupPeople(tx, group)).filter((person) => person !== currentUser().id);
/** Who belongs to an activity: everyone already marked, and the members of the group at that time. A later move changes neither. */
const roster = (activity: Activity): Prisma.EnrollmentWhereInput => {
  const at = rosterClosesAt(activity);
  return {
    ...notWithdrawn,
    OR: [
      { attendances: { some: { activityId: activity.id } } },
      { memberships: { some: { groupId: activity.groupId, joinedAt: { lte: at }, OR: [{ leftAt: null }, { leftAt: { gt: at } }] } } },
    ],
  };
};

@Injectable()
export class ActivitiesService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string, query: ActivitiesQuery): Promise<Paged<ActivityRow>> {
    const plan = await getPlan(this.db, planId);
    const records = await this.db.activity.findMany({
      where: { group: { AND: [{ planId: plan.id }, groupScope()] } }, include: activityInclude, orderBy: [{ startAt: 'asc' }, { group: { name: 'asc' } }],
    });
    const rows = records.map(activityRow);
    const data = rows.filter((a) => (!query.status || a.display === query.status) && (!query.groupId || a.groupId === query.groupId));
    return { ...page(query, data, (a) => [a.code, a.title, a.groupName, a.location]), counts: countBy(rows, (a) => a.display) };
  }

  async exportList(planId: string, query: ActivitiesExportQuery) {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.activity.findMany({
      where: { groupId: query.groupId ?? undefined, group: { AND: [{ planId: plan.id }, groupScope()] } }, include: activityInclude,
      orderBy: [{ startAt: 'asc' }, { group: { name: 'asc' } }],
    });
    const data = rows.map(activityRow).filter((row) => !query.status || row.display === query.status);
    const picked = pickRows(query, matching(query, data, (row) => [row.code, row.title, row.groupName, row.location]), (row) => row.id);
    return deliver(this.db, {
      title: `Lịch ${plan.code}`, kind: 'Lịch', fileName: 'Lich', planId: plan.id, planCode: plan.code, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã', kind: 'text' }, { header: 'Nội dung', kind: 'text' }, { header: 'Nhóm', kind: 'text' },
        { header: 'Bắt đầu', kind: 'text' }, { header: 'Kết thúc', kind: 'text' }, { header: 'Trạng thái', kind: 'text' },
        { header: 'Đã điểm danh', kind: 'int' }, { header: 'Sĩ số', kind: 'int' },
      ],
      rows: picked.map((row) => [row.code, row.title, row.groupName, timeCell(row.startAt), timeCell(row.endAt), statusCell('activity', row.display), row.attendanceDone, row.attendanceTotal]),
    });
  }

  async exportAttendance(id: string, query: ExportQuery) {
    const activity = await getActivity(this.db, id);
    const { data } = await this.attendance(id);
    const picked = pickRows(query, matching(query, data, (row) => [row.studentCode, row.fullName, row.note]), (row) => row.enrollmentId);
    return deliver(this.db, {
      title: `Điểm danh ${activityCode(activity.seq)}`, kind: 'Điểm danh', fileName: 'Diem-danh', planId: activity.group.planId, format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Tự điểm danh lúc', kind: 'text' },
        { header: 'Trạng thái', kind: 'text' }, { header: 'Ghi chú', kind: 'text' },
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, timeCell(row.checkedInAt), statusCell('attendance', row.status), row.note]),
    });
  }

  async detail(id: string): Promise<ActivityRow> {
    await getActivity(this.db, id);
    return activityRow(await this.db.activity.findUniqueOrThrow({ where: { id }, include: activityInclude }));
  }

  create(planId: string, dto: CreateActivityDto) {
    const { groupIds, reason: _, ...fields } = dto;
    return this.db.write(async (tx) => {
      const plan = await lockPlan(tx, planId, working);
      checkTimes(plan, dto);
      const ids = [...new Set(groupIds)];
      const groups = await tx.internshipGroup.findMany({ where: { AND: [{ id: { in: ids }, planId }, groupScope()] }, orderBy: { name: 'asc' } });
      if (groups.length < ids.length) notFound();
      const place = fields.location ? `, ${fields.location}` : '';
      for (const group of groups) {
        const created = await tx.activity.create({ data: { ...fields, groupId: group.id } });
        if (plan.status !== 'PUBLISHED') continue;
        await notify(tx, await others(tx, group), stored('Lịch mới: {title}', { title: fields.title }),
          stored('Thời gian: {time}{place}.', { time: formatTimeRange(fields.startAt, fields.endAt), place }),
          { page: 'schedule', query: { activity: created.id } });
      }
      await audit(tx, 'activity.create', stored('Thêm hoạt động {title} cho {groups}', { title: fields.title, groups: groups.map((g) => g.name).join(', ') }), { planId });
    });
  }

  update(id: string, dto: ActivityDto) {
    return this.change(id, working, async (tx, activity, plan) => {
      if (activity.status !== 'PLANNED') rule(t('Chỉ sửa được hoạt động chưa hoàn thành và chưa hủy.'));
      checkTimes(plan, dto);
      const { title, startAt, endAt, group } = activity;
      const hasMoved = dto.startAt.getTime() !== startAt.getTime() || dto.endAt.getTime() !== endAt.getTime();
      if (hasMoved) await this.checkMove(tx, activity, dto);
      const why = hasMoved && plan.status === 'PUBLISHED' ? needReason(dto) : null;
      const { reason: _, ...fields } = dto;
      await tx.activity.update({ where: { id }, data: fields });
      await audit(tx, 'activity.update', stored('Cập nhật hoạt động {title} của {name}', { title: dto.title, name: group.name }), {
        planId: plan.id, entityId: id, reason: why, before: { title, startAt, endAt }, after: { title: dto.title, startAt: dto.startAt, endAt: dto.endAt },
      });
      if (why) {
        await notify(tx, await others(tx, group), stored('Đổi lịch: {title}', { title: dto.title }),
          stored('Thời gian mới: {endAt}. Lý do: {why}', { endAt: formatTimeRange(dto.startAt, dto.endAt), why }),
          { page: 'schedule', query: { activity: id } });
      }
    });
  }

  complete(id: string) {
    return this.change(id, ['PUBLISHED'], async (tx, activity, plan) => {
      const { title, group } = activity;
      if (activity.status !== 'PLANNED') stateChanged();
      if (activityDisplay(activity) === 'UPCOMING') rule(t('Hoạt động chưa bắt đầu nên chưa thể đánh dấu hoàn thành.'));
      await tx.activity.update({ where: { id }, data: { status: 'COMPLETED' } });
      await audit(tx, 'activity.complete', stored('{name} hoàn thành hoạt động {title}', { name: group.name, title }), { planId: plan.id, entityId: id });
    });
  }

  cancel(id: string, why: string) {
    return this.change(id, working, async (tx, { status, title, group }, plan) => {
      if (status !== 'PLANNED') stateChanged();
      await tx.activity.update({ where: { id }, data: { status: 'CANCELLED', cancelReason: why } });
      await audit(tx, 'activity.cancel', stored('Hủy hoạt động {title} của {name}', { title, name: group.name }), { planId: plan.id, entityId: id, reason: why });
      if (plan.status === 'PUBLISHED') await notify(tx, await others(tx, group), stored('Hủy hoạt động: {title}', { title }), stored('Lý do: {why}', { why }), { page: 'schedule', query: { activity: id } });
    });
  }

  async attendance(id: string): Promise<Items<AttendanceRow>> {
    const activity = await getActivity(this.db, id);
    const rows = await this.db.enrollment.findMany({
      where: roster(activity),
      include: { student: { include: { user: true } }, attendances: { where: { activityId: id } }, checkIns: { where: { activityId: id } } },
      orderBy: { student: { studentCode: 'asc' } },
    });
    return {
      data: rows.map((e) => ({
        enrollmentId: e.id, studentCode: e.student.studentCode, fullName: e.student.user.fullName, status: e.attendances[0]?.status ?? null, note: e.attendances[0]?.note ?? null,
        recordedAt: e.attendances[0]?.recordedAt.toISOString() ?? null, checkedInAt: e.checkIns[0]?.checkedInAt.toISOString() ?? null,
      })),
    };
  }

  /** BR-27: the student says "I am here". The supervisor's mark still decides. */
  checkIn(id: string) {
    return this.change(id, ['PUBLISHED'], async (tx, activity, plan) => {
      if (activity.status === 'CANCELLED') rule(t('Hoạt động đã bị hủy.'));
      if (!checkInIsOpen(activity)) rule(t('Chỉ tự điểm danh được từ 30 phút trước giờ bắt đầu đến hết ngày diễn ra hoạt động.'));
      const { id: enrollmentId, attendances } = found(await tx.enrollment.findFirst({
        where: { AND: [{ studentId: currentUser().id }, roster(activity)] }, include: { attendances: { where: { activityId: id } } },
      }));
      if (attendances.length) rule(t('Người hướng dẫn đã điểm danh buổi này.'));
      if (await tx.checkIn.findUnique({ where: { activityId_enrollmentId: { activityId: id, enrollmentId } } })) stateChanged();
      await tx.checkIn.create({ data: { activityId: id, enrollmentId } });
      await audit(tx, 'attendance.check-in', stored('{name} tự điểm danh {title}', { name: currentUser().fullName, title: activity.title }), { planId: plan.id, entityId: id });
    });
  }

  /** BR-12. */
  saveAttendance(id: string, { items }: AttendanceDto) {
    return this.change(id, ['PUBLISHED'], async (tx, activity, plan) => {
      const { title, group } = activity;
      if (activity.status === 'CANCELLED') rule(t('Hoạt động đã bị hủy.'));
      if (activityDisplay(activity) === 'UPCOMING') rule(t('Chỉ điểm danh được từ khi hoạt động bắt đầu.'));
      const ids = [...new Set(items.map((item) => item.enrollmentId))];
      if ((await tx.enrollment.count({ where: { AND: [{ id: { in: ids } }, roster(activity)] } })) < ids.length) notFound();
      const marked = await tx.attendance.findMany({ where: { activityId: id, enrollmentId: { in: ids } }, include: { enrollment: { select: { student: { select: { user: { select: { fullName: true } } } } } } } });
      const unseen = marked.filter((row) => items.some((item) => item.enrollmentId === row.enrollmentId && item.seenAt !== undefined && item.seenAt !== row.recordedAt.toISOString()));
      if (unseen.length) {
        fail(409, 'STATE_CHANGED', t('Người khác vừa điểm danh {list}. Hãy đối chiếu rồi lưu lại.', { list: unseen.map((row) => row.enrollment.student.user.fullName).join(', ') }));
      }
      for (const { enrollmentId, status, note } of items) {
        const fields = { status, note, recordedById: currentUser().id, recordedAt: new Date() };
        await tx.attendance.upsert({
          where: { activityId_enrollmentId: { activityId: id, enrollmentId } }, create: { activityId: id, enrollmentId, ...fields }, update: fields,
        });
      }
      await audit(tx, 'attendance.save', stored('Điểm danh {title} của {name}', { title, name: group.name }), { planId: plan.id, entityId: id, after: { items } });
    });
  }

  /** What was recorded at the old time must not count for a session that has yet to take place, and homework stays due after the start (BR-36). */
  private async checkMove(tx: Db, { id, startAt }: Activity, dto: ActivityDto) {
    const isOtherDay = dayOf(dto.startAt) !== dayOf(startAt);
    if (isOtherDay || dto.startAt > new Date()) {
      // A check-in is for the whole day, so a later hour on that day keeps it.
      const recorded = (await tx.attendance.count({ where: { activityId: id } })) + (isOtherDay ? await tx.checkIn.count({ where: { activityId: id } }) : 0);
      if (recorded) rule(t('Buổi này đã có điểm danh hoặc sinh viên tự báo có mặt nên không dời được. Hãy hủy buổi này và tạo buổi mới.'));
    }
    const early = await tx.homework.findMany({ where: { activityId: id, dueAt: { lte: dto.startAt } }, orderBy: { dueAt: 'asc' }, select: { title: true } });
    if (early.length) rule(t('Hạn nộp phải sau giờ bắt đầu buổi. Hãy lùi hạn nộp của bài tập trước: {list}.', { list: early.map((row) => row.title).join(', ') }));
  }

  /** Runs a step with the plan and the activity locked, so two requests cannot both finish or cancel it. */
  private change(id: string, allowed: PlanStatus[], step: (tx: Db, activity: Awaited<ReturnType<typeof getActivity>>, plan: InternshipPlan) => Promise<void>) {
    return this.db.write(async (tx) => {
      const { group } = await getActivity(tx, id);
      const plan = await lockPlan(tx, group.planId, allowed);
      await tx.$queryRaw`SELECT id FROM activities WHERE id = ${id}::uuid FOR UPDATE`;
      await step(tx, await getActivity(tx, id), plan);
    });
  }
}
