import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { formatDateTime, formatTimeRange } from '../../common/format.ts';
import { stored } from '../../common/i18n.ts';
import { notify } from '../../db/log.ts';
import { groupPeople } from '../../db/people.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { activityDisplay } from '../../db/rows.ts';
import { Prisma, type PrismaClient } from '../../generated/prisma/client.ts';
import type { SubmissionStatus } from '../../generated/prisma/enums.ts';

const SOON_MS = 24 * 60 * 60_000;
const EVERY_MS = 15 * 60_000;
const stillOpen = (status: SubmissionStatus | undefined) => !status || status === 'NEEDS_REVISION' || status === 'RECALLED';

/** Sends one mailbox reminder. A second call for the same person, item and moment does nothing. */
async function remind(db: PrismaClient, userId: string, kind: string, entityId: string, stamp: string, title: ReturnType<typeof stored>, content: ReturnType<typeof stored>, link: { page: string; query: Record<string, string> }) {
  try {
    await db.$transaction(async (tx: Db) => {
      await tx.reminderSend.create({ data: { userId, kind, entityId, stamp } });
      await notify(tx, [userId], title, content, link);
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
  }
}

/** Looks through published placements and writes the reminders that are due now. */
export async function sendDueReminders(db: PrismaClient, now = new Date()) {
  const soon = new Date(now.getTime() + SOON_MS);
  const activities = await db.activity.findMany({
    where: { status: 'PLANNED', group: { plan: { status: 'PUBLISHED' } } },
    include: { group: true },
  });
  for (const activity of activities) {
    const display = activityDisplay(activity);
    const stamp = activity.startAt.toISOString();
    if (activity.startAt > now && activity.startAt <= soon) {
      for (const userId of await groupPeople(db, activity.group)) {
        if (!userId) continue;
        await remind(db, userId, 'ACTIVITY_SOON', activity.id, stamp,
          stored('Hoạt động sắp diễn ra: {title}', { title: activity.title }),
          stored('{title} bắt đầu lúc {time}.', { title: activity.title, time: formatTimeRange(activity.startAt, activity.endAt) }),
          { page: 'schedule', query: { activity: activity.id } });
      }
    }
    if (display === 'OVERDUE') {
      for (const userId of [activity.group.lecturerId, activity.group.mentorId]) {
        if (!userId) continue;
        await remind(db, userId, 'ACTIVITY_OVERDUE', activity.id, activity.endAt.toISOString(),
          stored('Hoạt động đã kết thúc: {title}', { title: activity.title }),
          stored('{title} của {group} đã kết thúc. Hãy cập nhật điểm danh và tình trạng.', { title: activity.title, group: activity.group.name }),
          { page: 'schedule', query: { activity: activity.id } });
      }
    }
  }

  // Homework: only students who have not handed it in.
  const homework = await db.homework.findMany({
    where: { dueAt: { lte: soon }, activity: { status: { not: 'CANCELLED' }, group: { plan: { status: 'PUBLISHED' } } } },
    include: {
      activity: { select: { group: { select: { enrollments: { where: { status: 'CONFIRMED' }, select: { id: true, studentId: true } } } } } },
      submissions: { where: { status: { in: ['SUBMITTED', 'CONFIRMED'] } }, select: { enrollmentId: true } },
    },
  });
  for (const { id, title, dueAt, activityId, activity, submissions } of homework) {
    const link = { page: 'schedule', query: { activity: activityId, open: 'homework' } };
    const isSoon = dueAt > now;
    for (const { id: enrollmentId, studentId } of activity.group.enrollments) {
      if (submissions.some((row) => row.enrollmentId === enrollmentId)) continue;
      await remind(db, studentId, isSoon ? 'HOMEWORK_SOON' : 'HOMEWORK_OVERDUE', id, dueAt.toISOString(),
        isSoon ? stored('Sắp đến hạn nộp: {title}', { title }) : stored('Đã quá hạn nộp: {title}', { title }),
        isSoon ? stored('Hạn nộp {title} là {dueAt}.', { title, dueAt: formatDateTime(dueAt) }) : stored('{title} đã quá hạn từ {dueAt}. Bạn vẫn nộp được, bài sẽ được ghi là nộp trễ.', { title, dueAt: formatDateTime(dueAt) }),
        link);
    }
  }

  const enrollments = await db.enrollment.findMany({
    where: { status: 'CONFIRMED', groupId: { not: null }, plan: { status: 'PUBLISHED' } },
    select: {
      id: true, studentId: true, groupId: true, planId: true,
      submissions: { orderBy: { attemptNo: 'desc' }, select: { requirementId: true, status: true } },
    },
  });
  const requirements = await db.evidenceRequirement.findMany({
    where: { plan: { status: 'PUBLISHED' }, dueAt: { lte: soon } },
    include: { closures: { select: { groupId: true } } },
  });
  for (const enrollment of enrollments) {
    for (const requirement of requirements.filter((row) => row.planId === enrollment.planId)) {
      if (requirement.closures.some((row) => row.groupId === enrollment.groupId)) continue;
      const current = enrollment.submissions.find((row) => row.requirementId === requirement.id && row.status !== 'RECALLED');
      if (!stillOpen(current?.status)) continue;
      const dueAt = formatDateTime(requirement.dueAt);
      const stamp = requirement.dueAt.toISOString();
      if (requirement.dueAt > now) {
        await remind(db, enrollment.studentId, 'EVIDENCE_SOON', requirement.id, stamp,
          stored('Sắp đến hạn nộp: {title}', { title: requirement.title }),
          stored('Hạn nộp {title} là {dueAt}.', { title: requirement.title, dueAt }),
          { page: 'tracking', query: { item: requirement.id } });
      } else {
        await remind(db, enrollment.studentId, 'EVIDENCE_OVERDUE', requirement.id, stamp,
          stored('Đã quá hạn nộp: {title}', { title: requirement.title }),
          stored('{title} đã quá hạn từ {dueAt}. Bạn vẫn nộp được nếu giảng viên chưa đóng nhận bài.', { title: requirement.title, dueAt }),
          { page: 'tracking', query: { item: requirement.id } });
      }
    }
  }
}

@Injectable()
export class RemindersService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running = false;
  constructor(private readonly db: PrismaService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    void this.run();
    this.timer = setInterval(() => void this.run(), EVERY_MS);
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run() {
    if (this.running) return;
    this.running = true;
    try {
      await sendDueReminders(this.db);
    } catch (error) {
      console.error(error);
    } finally {
      this.running = false;
    }
  }
}
