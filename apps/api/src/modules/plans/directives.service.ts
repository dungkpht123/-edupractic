import { Injectable } from '@nestjs/common';
import type { DirectiveRow, Items } from '@edupractic/contract';
import { currentUser } from '../../common/context.ts';
import { found, stateChanged } from '../../common/errors.ts';
import { stored } from '../../common/i18n.ts';
import { audit, notify } from '../../db/log.ts';
import { usersWithRole } from '../../db/people.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { nameOrNull, person, personName } from '../../db/rows.ts';
import { getPlan, lockPlan, working } from '../../db/scope.ts';
import type { DirectiveDto } from './plans.dto.ts';

/** BR-32. What the leader asks of the office while a plan is reviewed or carried out, and what the office did about it. */
@Injectable()
export class DirectivesService {
  constructor(private readonly db: PrismaService) {}

  async list(planId: string): Promise<Items<DirectiveRow>> {
    const plan = await getPlan(this.db, planId);
    const rows = await this.db.planDirective.findMany({ where: { planId: plan.id }, include: { author: person, answeredBy: person }, orderBy: { createdAt: 'desc' } });
    return {
      data: rows.map((d) => ({
        id: d.id, kind: d.kind, content: d.content, author: personName(d.author), at: d.createdAt.toISOString(), answer: d.answer, answeredBy: nameOrNull(d.answeredBy),
        answeredAt: d.answeredAt?.toISOString() ?? null,
      })),
    };
  }

  create(planId: string, { kind, content }: DirectiveDto) {
    return this.db.write(async (tx) => {
      const { name } = await lockPlan(tx, planId, ['SUBMITTED', ...working]);
      const { id } = await tx.planDirective.create({ data: { planId, kind, content, authorId: currentUser().id } });
      const text = kind === 'ADJUSTMENT' ? stored('Yêu cầu điều chỉnh {name}', { name }) : stored('Gửi ý kiến chỉ đạo về {name}', { name });
      await audit(tx, 'directive.create', text, { planId, entityId: id, reason: content });
      await notify(tx, await usersWithRole(tx, 'MANAGER'), kind === 'ADJUSTMENT' ? stored('Lãnh đạo yêu cầu điều chỉnh') : stored('Ý kiến chỉ đạo mới'), stored('{name}: {content}', { name, content }));
      return { id };
    });
  }

  answer(id: string, answer: string) {
    return this.db.write(async (tx) => {
      const { planId, authorId } = found(await tx.planDirective.findUnique({ where: { id } }));
      const { name } = await lockPlan(tx, planId, ['DRAFT', 'SUBMITTED', ...working]);
      const { count } = await tx.planDirective.updateMany({ where: { id, answer: null }, data: { answer, answeredById: currentUser().id, answeredAt: new Date() } });
      if (count === 0) stateChanged();
      await audit(tx, 'directive.answer', stored('Phản hồi ý kiến chỉ đạo về {name}', { name }), { planId, entityId: id, reason: answer });
      await notify(tx, [authorId], stored('Ý kiến chỉ đạo đã được phản hồi'), stored('{name}: {content}', { name, content: answer }));
    });
  }
}
