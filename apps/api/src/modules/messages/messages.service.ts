import { Injectable } from '@nestjs/common';
import type { Paged, Thread, ThreadKind, ThreadRow } from '@edupractic/contract';
import { acts, context, currentUser } from '../../common/context.ts';
import { notFound, rule } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { page } from '../../common/list.ts';
import { notify } from '../../db/log.ts';
import { usersWithRole } from '../../db/people.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { nameOrNull, notWithdrawn, person, personName, studentIdentity } from '../../db/rows.ts';
import { enrollmentScope, getPlan, groupScope, isOffice, lockPlan } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { ThreadsQuery } from './messages.dto.ts';

/** A placement lasts weeks, so a thread stays short. Messages older than these are not read back. */
const NEWEST = 500;
const supervisors = { include: { lecturer: { select: { user: person } }, mentor: { select: { user: person } } } } satisfies Prisma.InternshipGroupDefaultArgs;
const namesOf = (group: Prisma.InternshipGroupGetPayload<typeof supervisors>) =>
  [nameOrNull(group.lecturer?.user), nameOrNull(group.mentor?.user)].filter(Boolean).join(' · ') || t('Chưa có người hướng dẫn');
const target = (kind: ThreadKind, id: string) => (kind === 'STUDENT' ? { enrollmentId: id } : { groupId: id });

/**
 * Two kinds of talk (BR-31). In a student's thread the student, the lecturer and the mentor answer each other.
 * In a group's thread the two supervisors agree with each other and with the office; students do not see it.
 */
@Injectable()
export class MessagesService {
  constructor(private readonly db: PrismaService) {}

  async threads(planId: string, query: ThreadsQuery): Promise<Paged<ThreadRow>> {
    const plan = await getPlan(this.db, planId);
    const isStudent = acts('STUDENT');
    const [groups, enrollments] = await Promise.all([
      isStudent ? [] : this.db.internshipGroup.findMany({ where: { AND: [{ planId: plan.id }, groupScope()] }, ...supervisors, orderBy: { name: 'asc' } }),
      this.db.enrollment.findMany({
        where: { AND: [{ planId: plan.id, ...notWithdrawn, groupId: { not: null } }, enrollmentScope()] }, include: { student: studentIdentity.student, group: supervisors },
        orderBy: { student: { studentCode: 'asc' } },
      }),
    ]);
    const listed = [
      ...groups.map((g) => ({ id: g.id, kind: 'GROUP' as ThreadKind, title: g.name, subtitle: namesOf(g) })),
      ...enrollments.map((e) => ({
        id: e.id, kind: 'STUDENT' as ThreadKind, title: isStudent ? namesOf(e.group!) : e.student.user.fullName,
        subtitle: isStudent ? e.group!.name : `${e.student.studentCode} · ${e.group!.name}`,
      })),
    ].filter((thread) => !query.kind || thread.kind === query.kind);
    const latest = await this.latest(listed.map((thread) => thread.id));
    const rows = listed.map((thread): ThreadRow => {
      const last = latest.get(thread.id);
      return { ...thread, lastMessage: last?.content ?? null, lastAt: last?.at.toISOString() ?? null, unread: last?.unread ?? 0 };
    });
    // The newest talk first, then the threads nobody has started, in their own order.
    rows.sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? ''));
    return page(query, rows, (row) => [row.title, row.subtitle]);
  }

  async thread(id: string): Promise<Thread> {
    const { planId, kind, title, canWrite } = await this.find(this.db, id);
    const rows = await this.db.message.findMany({ where: target(kind, id), include: { author: person }, orderBy: { createdAt: 'desc' }, take: NEWEST });
    return {
      id, planId, kind, title, canWrite,
      data: rows.reverse().map((m) => ({
        id: m.id, authorName: personName(m.author), authorRole: m.authorRole, content: m.content, at: m.createdAt.toISOString(), isMine: m.authorId === currentUser().id,
      })),
    };
  }

  send(id: string, content: string) {
    return this.db.write(async (tx) => {
      const { planId } = await this.find(tx, id);
      await lockPlan(tx, planId, ['PUBLISHED']);
      const { kind, title, canWrite, people } = await this.find(tx, id);
      if (!canWrite) rule(t('Cuộc trao đổi này đã đóng.'));
      const me = currentUser();
      const at = new Date();
      const office = kind === 'GROUP' ? await usersWithRole(tx, 'MANAGER') : await this.officeIn(tx, id);
      const caughtUp = await this.withoutUnread(tx, id, [...people, ...office].filter((one) => one !== null && one !== me.id) as string[]);
      await tx.message.create({ data: { ...target(kind, id), authorId: me.id, authorRole: context().role!, content, createdAt: at } });
      await this.markRead(tx, id, at);
      // One notice until the thread is opened again, however many messages follow.
      await notify(tx, caughtUp, stored('Tin nhắn mới từ {name}', { name: me.fullName }), stored('Mở mục Trao đổi để đọc và trả lời. Chủ đề: {title}.', { title }));
    });
  }

  async read(id: string, until: Date) {
    await this.find(this.db, id);
    await this.markRead(this.db, id, new Date(Math.min(until.getTime(), Date.now())));
  }

  /** The enrollment or the group behind an id. Out of scope answers 404. */
  private async find(db: Db, id: string): Promise<{ kind: ThreadKind; planId: string; title: string; canWrite: boolean; people: (string | null)[] }> {
    const enrollment = await db.enrollment.findFirst({
      where: { AND: [{ id, groupId: { not: null } }, enrollmentScope()] }, include: { plan: true, group: true, student: { select: { user: { select: { fullName: true } } } } },
    });
    if (enrollment) {
      const { planId, plan, group, status, studentId, student } = enrollment;
      return {
        kind: 'STUDENT', planId, title: student.user.fullName, canWrite: plan.status === 'PUBLISHED' && status !== 'WITHDRAWN',
        people: [studentId, group!.lecturerId, group!.mentorId],
      };
    }
    const group = acts('STUDENT') ? null : await db.internshipGroup.findFirst({ where: { AND: [{ id }, groupScope()] }, include: { plan: true } });
    if (!group) return notFound();
    return { kind: 'GROUP', planId: group.planId, title: group.name, canWrite: group.plan.status === 'PUBLISHED', people: [group.lecturerId, group.mentorId] };
  }

  /** The office may look into a student's thread, but only hears about the ones it has written in. */
  private async officeIn(tx: Db, enrollmentId: string) {
    const rows = await tx.message.findMany({ where: { enrollmentId, authorRole: { in: ['MANAGER', 'SUPER_ADMIN'] } }, distinct: ['authorId'], select: { authorId: true } });
    return rows.map((row) => row.authorId);
  }

  private async markRead(db: Db, threadId: string, readAt: Date) {
    const userId = currentUser().id;
    await db.messageRead.upsert({ where: { userId_threadId: { userId, threadId } }, create: { userId, threadId, readAt }, update: { readAt } });
  }

  private async withoutUnread(tx: Db, threadId: string, userIds: string[]) {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT u.id FROM unnest(${userIds}::uuid[]) AS u(id)
      LEFT JOIN message_reads r ON r.user_id = u.id AND r.thread_id = ${threadId}::uuid
      WHERE NOT EXISTS (
        SELECT 1 FROM messages m
        WHERE (m.enrollment_id = ${threadId}::uuid OR m.group_id = ${threadId}::uuid) AND m.author_id <> u.id AND (r.read_at IS NULL OR m.created_at > r.read_at)
      )`;
    return rows.map((row) => row.id);
  }

  /** The last message of each thread, and how many the reader has not seen. A student's thread counts for the office once it has been opened. */
  private async latest(ids: string[]) {
    const me = currentUser().id;
    const rows = await this.db.$queryRaw<{ id: string; at: Date; content: string; unread: number }[]>`
      SELECT coalesce(m.enrollment_id, m.group_id) AS id, max(m.created_at) AS at, (array_agg(m.content ORDER BY m.created_at DESC))[1] AS content,
        (count(*) FILTER (WHERE m.author_id <> ${me}::uuid AND CASE
          WHEN r.read_at IS NULL THEN m.group_id IS NOT NULL OR NOT ${isOffice()}::boolean
          ELSE m.created_at > r.read_at END))::int AS unread
      FROM messages m LEFT JOIN message_reads r ON r.user_id = ${me}::uuid AND r.thread_id = coalesce(m.enrollment_id, m.group_id)
      WHERE m.enrollment_id = ANY(${ids}::uuid[]) OR m.group_id = ANY(${ids}::uuid[])
      GROUP BY 1`;
    return new Map(rows.map((row) => [row.id, row]));
  }
}
