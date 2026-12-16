// Creates the first administrator. Does nothing when there is one already, so it is safe to run on every start.
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadEnv } from '../src/env.ts';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { permissions } from '../src/modules/auth/permissions.ts';

loadEnv();
const { DATABASE_URL, ADMIN_USERNAME, ADMIN_PASSWORD, NODE_ENV } = process.env;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

if (await db.userRole.findFirst({ where: { role: 'ADMIN' } })) {
  console.log('An administrator exists already.');
  const holder = await db.user.findFirst({ where: { roles: { some: { role: 'ADMIN' } } }, include: { roles: { select: { role: true } } } });
  if (holder && !holder.roles.some((row) => row.role === 'SUPER_ADMIN')) {
    await db.userRole.create({ data: { userId: holder.id, role: 'SUPER_ADMIN' } });
    console.log('Granted Super Admin to the existing administrator.');
  }
} else {
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD) throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD to create the first administrator.');
  await db.user.create({
    data: {
      username: ADMIN_USERNAME.toLowerCase(), fullName: 'Quản trị viên', passwordHash: await hash(ADMIN_PASSWORD), status: 'ACTIVE',
      // On a real server the first sign-in has to replace the password from the settings file.
      mustChangePassword: NODE_ENV === 'production', roles: { create: [{ role: 'ADMIN' }, { role: 'SUPER_ADMIN' }] },
    },
  });
  console.log(`Created the administrator "${ADMIN_USERNAME}".`);
}
if (await db.rolePermission.count() === 0) {
  await db.rolePermission.createMany({
    data: permissions.flatMap((item) => item.roles.map((role) => ({ role, code: item.code }))),
  });
  console.log('Filled the default role permissions.');
}
await db.$disconnect();
