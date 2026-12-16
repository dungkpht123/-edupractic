import { Injectable } from '@nestjs/common';
import type { ClosureRow, Items } from '@edupractic/contract';
import { currentUser } from '../../common/context.ts';
import { found, stateChanged } from '../../common/errors.ts';
import { stored } from '../../common/i18n.ts';
import { audit, notify } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { active, nameOrNull, person } from '../../db/rows.ts';
import { getGroup, getPlan, groupScope, lockPlan } from '../../db/scope.ts';

const handedIn = { in: ['SUBMITTED', 'CONFIRMED'] as ('SUBMITTED' | 'CONFIRMED')[] };

/** BR-34. A late file is still taken until the lecturer closes the item for their group. */
@Injectable()
export class ClosuresService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string): Promise<Items<ClosureRow>> {
    const plan = await getPlan(this.db, planId);
    const [requirements, groups] = await Promise.all([
      this.db.evidenceRequirement.findMany({ where: { planId: plan.id }, orderBy: [{ dueAt: 'asc' }, { title: 'asc' }] }),
      this.db.internshipGroup.findMany({
        where: { AND: [{ planId: plan.id }, groupScope()] }, orderBy: { name: 'asc' },
        include: { closures: { include: { closedBy: person } }, enrollments: { where: active, select: { submissions: { where: { status: handedIn }, select: { requirementId: true } } } } },
      }),
    ]);
    return {
      data: groups.flatMap((g) =>
        requirements.map<ClosureRow>((r) => {
          const closure = g.closures.find((row) => row.requirementId === r.id);
          return {
            groupId: g.id, groupName: g.name, requirementId: r.id, requirementTitle: r.title, dueAt: r.dueAt.toISOString(),
            handedIn: g.enrollments.filter((e) => e.submissions.some((s) => s.requirementId === r.id)).length, students: g.enrollments.length,
            closedAt: closure?.closedAt.toISOString() ?? null, closedBy: nameOrNull(closure?.closedBy),
          };
        })),
    };
  }

  close(groupId: string, requirementId: string) {
    return this.db.write(async (tx) => {
      const { planId, name, title } = await this.lock(tx, groupId, requirementId);
      const { count } = await tx.submissionClosure.createMany({ data: { groupId, requirementId, planId, closedById: currentUser().id }, skipDuplicates: true });
      if (count === 0) stateChanged();
      await audit(tx, 'submission.close', stored('Đóng nhận {title} của {name}', { title, name }), { planId, entityId: requirementId });
      await notify(tx, await this.waiting(tx, groupId, requirementId), stored('Đã đóng nhận: {title}', { title }), stored('Giảng viên đã đóng nhận {title}. Hãy liên hệ giảng viên nếu bạn cần nộp.', { title }));
    });
  }

  reopen(groupId: string, requirementId: string) {
    return this.db.write(async (tx) => {
      const { planId, name, title } = await this.lock(tx, groupId, requirementId);
      const { count } = await tx.submissionClosure.deleteMany({ where: { groupId, requirementId } });
      if (count === 0) stateChanged();
      await audit(tx, 'submission.reopen', stored('Mở lại nhận {title} của {name}', { title, name }), { planId, entityId: requirementId });
      await notify(tx, await this.waiting(tx, groupId, requirementId), stored('Mở lại nhận: {title}', { title }), stored('Giảng viên đã mở lại, bạn có thể nộp {title}.', { title }));
    });
  }

  /** Waits for files that are being handed in, so none slips in after the item is closed. */
  private async lock(tx: Db, groupId: string, requirementId: string) {
    const { planId, name } = await getGroup(tx, groupId);
    await lockPlan(tx, planId, ['PUBLISHED'], 'UPDATE');
    const { title } = found(await tx.evidenceRequirement.findFirst({ where: { id: requirementId, planId } }));
    return { planId, name, title };
  }

  /** Students of the group who still owe the item. */
  private async waiting(tx: Db, groupId: string, requirementId: string) {
    const rows = await tx.enrollment.findMany({
      where: { groupId, status: 'CONFIRMED', submissions: { none: { requirementId, status: handedIn } } }, select: { studentId: true },
    });
    return rows.map((row) => row.studentId);
  }
}
