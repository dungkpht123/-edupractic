import { Injectable } from '@nestjs/common';
import type { InboxRow, NotificationRow, Paged } from '@edupractic/contract';
import { statusCell, timeCell } from '../../common/cells.ts';
import { acts, context, currentUser } from '../../common/context.ts';
import { found, notFound, rule } from '../../common/errors.ts';
import { notificationCode } from '../../common/format.ts';
import { render, stored, t } from '../../common/i18n.ts';
import { roleLabel } from '../../common/labels.ts';
import { matching, page, pickRows } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { nameOrNull, notWithdrawn, person, personName } from '../../db/rows.ts';
import { getGroup } from '../../db/scope.ts';
import type { Notification, Prisma } from '../../generated/prisma/client.ts';
import type { InboxQuery, NotificationDto, OutboxExportQuery, OutboxQuery } from './notifications.dto.ts';

/** Title and content in the language of the reader. Only texts written by the system have params. */
export function textOf({ title, content, params }: Pick<Notification, 'title' | 'content' | 'params'>) {
  const own = params as { title: object; content: object } | null;
  return { title: render(title, own?.title), content: render(content, own?.content) };
}

const activityNotices = new Set(['Hoạt động sắp diễn ra: {title}', 'Hoạt động đã kết thúc: {title}', 'Lịch mới: {title}', 'Đổi lịch: {title}', 'Hủy hoạt động: {title}']);
const evidenceNotices = new Set(['Sắp đến hạn nộp: {title}', 'Đã quá hạn nộp: {title}']);

/** Where a click on this notice should go. Older activity notices still open the schedule by title. */
export function linkOf({ title, params }: Pick<Notification, 'title' | 'params'>) {
  const own = params as { title?: { title?: string }; link?: { page?: string; query?: Record<string, string> } } | null;
  if (own?.link?.page) return { page: own.link.page, query: own.link.query ?? {} };
  const name = typeof own?.title?.title === 'string' ? own.title.title : '';
  if (activityNotices.has(title) && name) return { page: 'schedule', query: { search: name } };
  if (evidenceNotices.has(title)) return { page: 'tracking', query: {} };
  return { page: null, query: {} };
}

type Target = Pick<Notification, 'targetRole' | 'targetPlanId' | 'targetGroupId'>;
/** Who gets a notification, as of now. People without an active account are left out. */
function audienceOf({ targetRole, targetPlanId, targetGroupId }: Target): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = { status: 'ACTIVE', roles: targetRole ? { some: { role: targetRole } } : undefined };
  // Office staff follow every plan, so a plan alone does not leave them out.
  const isStaff = targetRole && ['MANAGER', 'LEADER', 'ADMIN'].includes(targetRole);
  if (!targetGroupId && (!targetPlanId || isStaff)) return where;
  const groups = { some: targetGroupId ? { id: targetGroupId } : { planId: targetPlanId! } };
  const enrollments = { some: { ...notWithdrawn, ...(targetGroupId ? { groupId: targetGroupId } : { planId: targetPlanId! }) } };
  return { ...where, OR: [{ studentProfile: { enrollments } }, { lecturerProfile: { groups } }, { mentorProfile: { groups } }] };
}

const outboxInclude = {
  targetPlan: { select: { name: true } }, targetGroup: { select: { name: true } }, _count: { select: { recipients: true } },
} satisfies Prisma.NotificationInclude;

@Injectable()
export class NotificationsService {
  constructor(private readonly db: PrismaService) {}

  // Inbox ----------------------------------------------------------------------
  async inbox(query: InboxQuery): Promise<Paged<InboxRow>> {
    const rows = await this.db.notificationRecipient.findMany({
      where: { userId: currentUser().id, readAt: query.status === 'UNREAD' ? null : undefined }, include: { notification: { include: { sender: person } } },
      orderBy: { notification: { sentAt: 'desc' } },
    });
    const data = rows.map<InboxRow>(({ notification: n, readAt }) => ({
      id: n.id, code: notificationCode(n.seq), ...textOf(n), ...linkOf(n), sender: nameOrNull(n.sender) ?? t('Hệ thống'), sentAt: n.sentAt!.toISOString(), readAt: readAt?.toISOString() ?? null,
    }));
    return page(query, data, (n) => [n.title, n.content, n.sender]);
  }
  async unreadCount() {
    return { count: await this.db.notificationRecipient.count({ where: { userId: currentUser().id, readAt: null } }) };
  }
  async read(id: string) {
    const where = { notificationId: id, userId: currentUser().id };
    found(await this.db.notificationRecipient.findUnique({ where: { notificationId_userId: where } }));
    await this.db.notificationRecipient.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } });
  }
  async readAll() {
    await this.db.notificationRecipient.updateMany({ where: { userId: currentUser().id, readAt: null }, data: { readAt: new Date() } });
  }
  /** Marks only the chosen messages in this person's own mailbox. */
  async readSelected(ids: string[]) {
    const result = await this.db.notificationRecipient.updateMany({
      where: { userId: currentUser().id, notificationId: { in: [...new Set(ids)] }, readAt: null }, data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  // Outbox ---------------------------------------------------------------------
  /** Managers and the super administrator share one outbox. Lecturers see only their own. */
  private broad() {
    return acts('MANAGER') || context().role === 'SUPER_ADMIN';
  }
  private own(): Prisma.NotificationWhereInput {
    const mine = { senderId: currentUser().id };
    return this.broad() ? { OR: [mine, { sender: { roles: { some: { role: { in: ['MANAGER', 'ADMIN', 'SUPER_ADMIN'] } } } } }] } : mine;
  }

  async outbox(query: OutboxQuery): Promise<Paged<NotificationRow>> {
    const rows = await this.db.notification.findMany({
      where: { AND: [{ status: query.status ?? undefined }, this.own()] }, include: outboxInclude, orderBy: { createdAt: 'desc' },
    });
    const reads = await this.db.notificationRecipient.groupBy({
      by: ['notificationId'], where: { notificationId: { in: rows.map((n) => n.id) }, readAt: { not: null } }, _count: true,
    });
    const readCounts = new Map(reads.map((row) => [row.notificationId, row._count]));
    const data = rows.map<NotificationRow>((n) => ({
      id: n.id, code: notificationCode(n.seq), ...textOf(n), targetRole: n.targetRole, targetPlanId: n.targetPlanId, targetGroupId: n.targetGroupId,
      audience: `${n.targetRole ? roleLabel(n.targetRole) : t('Mọi người')}, ${n.targetGroup?.name ?? n.targetPlan?.name ?? t('toàn hệ thống')}`,
      status: n.status, createdAt: n.createdAt.toISOString(), sentAt: n.sentAt?.toISOString() ?? null, recipientCount: n._count.recipients, readCount: readCounts.get(n.id) ?? 0,
    }));
    const result = page(query, data, (n) => [n.code, n.title, n.content, n.audience]);
    // A draft has no recipients yet, so the number of people it would reach is counted, for the rows on this page only.
    for (const row of result.data) if (row.status === 'DRAFT') row.recipientCount = await this.db.user.count({ where: audienceOf(row) });
    return result;
  }

  /** Counts of sent and read messages. The body is left out, so another person's mail is not copied into the file. */
  async exportOutbox(query: OutboxExportQuery) {
    const rows = await this.db.notification.findMany({
      where: { AND: [{ status: query.status ?? undefined }, this.own()] }, include: outboxInclude, orderBy: { createdAt: 'desc' },
    });
    const reads = await this.db.notificationRecipient.groupBy({
      by: ['notificationId'], where: { notificationId: { in: rows.map((n) => n.id) }, readAt: { not: null } }, _count: true,
    });
    const readCounts = new Map(reads.map((row) => [row.notificationId, row._count]));
    const data = rows.map((n) => ({
      id: n.id, code: notificationCode(n.seq), title: textOf(n).title, targetRole: n.targetRole, targetPlanId: n.targetPlanId, targetGroupId: n.targetGroupId,
      audience: `${n.targetRole ? roleLabel(n.targetRole) : t('Mọi người')}, ${n.targetGroup?.name ?? n.targetPlan?.name ?? t('toàn hệ thống')}`,
      status: n.status, sentAt: n.sentAt?.toISOString() ?? '', recipientCount: n._count.recipients, readCount: readCounts.get(n.id) ?? 0,
    }));
    for (const row of data) if (row.status === 'DRAFT') row.recipientCount = await this.db.user.count({ where: audienceOf(row) });
    const picked = pickRows(query, matching(query, data, (row) => [row.code, row.title, row.audience]), (row) => row.id);
    return deliver(this.db, {
      title: 'Tình trạng thông báo đã gửi', kind: 'Thông báo', fileName: 'Thong-bao', format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã', kind: 'text' }, { header: 'Tiêu đề', kind: 'text' }, { header: 'Đối tượng', kind: 'text' },
        { header: 'Trạng thái', kind: 'text' }, { header: 'Người nhận', kind: 'int' }, { header: 'Đã đọc', kind: 'int' }, { header: 'Gửi lúc', kind: 'text' },
      ],
      rows: picked.map((row) => [row.code, row.title, row.audience, statusCell('notification', row.status), row.recipientCount, row.readCount, timeCell(row.sentAt)]),
    });
  }

  create(dto: NotificationDto) {
    return this.db.write(async (tx) => {
      await this.check(tx, dto);
      const { id } = await tx.notification.create({ data: { ...dto, senderId: currentUser().id } });
      return { id };
    });
  }

  update(id: string, dto: NotificationDto) {
    return this.db.write(async (tx) => {
      await this.draft(tx, id);
      await this.check(tx, dto);
      await tx.notification.update({ where: { id }, data: { ...dto } });
      return { id };
    });
  }

  remove(id: string) {
    return this.db.write(async (tx) => {
      await this.draft(tx, id);
      await tx.notification.delete({ where: { id } });
    });
  }

  send(id: string) {
    return this.db.write(async (tx) => {
      const notification = await this.draft(tx, id);
      const users = await tx.user.findMany({ where: audienceOf(notification), select: { id: true } });
      if (users.length === 0) rule(t('Không có ai thuộc đối tượng nhận đã chọn.'));
      await tx.notification.update({ where: { id }, data: { status: 'SENT', sentAt: new Date() } });
      await tx.notificationRecipient.createMany({ data: users.map((user) => ({ notificationId: id, userId: user.id })) });
      await audit(tx, 'notification.send', stored('Gửi thông báo {title}', { title: notification.title }), { planId: notification.targetPlanId, entityId: id });
      return { count: users.length };
    });
  }

  async recipients(id: string) {
    const notification = found(await this.db.notification.findFirst({
      where: { AND: [{ id }, this.own()] }, include: { recipients: { include: { user: person }, orderBy: { user: { fullName: 'asc' } } } },
    }));
    return { data: notification.recipients.map((r) => ({ id: r.userId, name: personName(r.user), readAt: r.readAt?.toISOString() ?? null })) };
  }

  private async draft(tx: Db, id: string) {
    await tx.$queryRaw`SELECT id FROM notifications WHERE id = ${id}::uuid FOR UPDATE`;
    const notification = found(await tx.notification.findFirst({ where: { AND: [{ id }, this.own()] } }));
    if (notification.status !== 'DRAFT') rule(t('Thông báo đã gửi nên không thể thay đổi.'));
    return notification;
  }
  private async check(tx: Db, { targetPlanId, targetGroupId }: NotificationDto) {
    if (!this.broad() && !targetGroupId) rule(t('Giảng viên chỉ gửi thông báo cho nhóm mình phụ trách. Vui lòng chọn nhóm.'));
    if (targetGroupId && targetPlanId && (await getGroup(tx, targetGroupId)).planId !== targetPlanId) notFound();
    else if (targetGroupId) await getGroup(tx, targetGroupId);
    else if (targetPlanId) found(await tx.internshipPlan.findUnique({ where: { id: targetPlanId } }));
  }
}
