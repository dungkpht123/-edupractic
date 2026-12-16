// Account rows behind every person. Used by the accounts page and by the people directory.
import { currentUser } from '../../common/context.ts';
import { duplicate } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';
import type { Db } from '../../db/prisma.service.ts';
import type { Role } from '../../generated/prisma/enums.ts';
import type { ContactDto, PersonDto } from './users.dto.ts';

export async function updateAccount(tx: Db, id: string, { fullName, email, phone }: ContactDto & { fullName?: string }) {
  await checkEmail(tx, email, id);
  await tx.user.update({ where: { id }, data: { fullName, email, phone } });
}

/** A person without a login yet: the administrator activates the account later. */
export async function createAccount(tx: Db, username: string, { fullName, email, phone }: PersonDto, roles: Role[]) {
  if (await tx.user.findFirst({ where: { username } })) duplicate(t('Tên đăng nhập {username} đã tồn tại.', { username }));
  await checkEmail(tx, email);
  return tx.user.create({
    data: { username, fullName, email, phone, roles: { createMany: { data: roles.map((role) => ({ role, grantedById: currentUser().id })) } } },
  });
}

async function checkEmail(tx: Db, email: string | null, exceptId?: string) {
  if (email && (await tx.user.findFirst({ where: { email, id: { not: exceptId } } }))) duplicate(t('Email này đã được dùng cho tài khoản khác.'));
}
