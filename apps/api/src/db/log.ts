import { context } from '../common/context.ts';
import type { StoredText } from '../common/i18n.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import type { Db } from './prisma.service.ts';

interface AuditDetails { entityId?: string; planId?: string | null; reason?: string | null; before?: object; after?: object }
const json = (value: object | undefined) => (value ? (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject) : undefined);

/** Writes one line of the audit log. Never pass passwords or tokens. */
export async function audit(tx: Db, action: string, text: StoredText, details: AuditDetails = {}) {
  const { user, role, ip } = context();
  await tx.auditLog.create({
    data: {
      actorId: user?.id, actorRole: role, ipAddress: ip, action, entityType: action.split('.')[0]!, label: text.key, params: text.params,
      entityId: details.entityId, planId: details.planId, reason: details.reason, before: json(details.before), after: json(details.after),
    },
  });
}

export interface NoticeLink { page: string; query: Record<string, string> }

/** Sends a notification written by the system. People without an active account are skipped. */
export async function notify(tx: Db, userIds: (string | null)[], title: StoredText, content: StoredText, link?: NoticeLink) {
  const ids = [...new Set(userIds.filter((id) => id !== null))];
  const users = ids.length ? await tx.user.findMany({ where: { id: { in: ids }, status: 'ACTIVE' }, select: { id: true } }) : [];
  if (users.length === 0) return;
  await tx.notification.create({
    data: {
      title: title.key, content: content.key, params: json({ title: title.params, content: content.params, ...(link ? { link } : {}) }), status: 'SENT', sentAt: new Date(),
      recipients: { createMany: { data: users.map((user) => ({ userId: user.id })) } },
    },
  });
}
