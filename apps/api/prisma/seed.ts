import { hash } from '@node-rs/argon2';
import { DatabaseConfigError } from '../src/db/connection.ts';
import { permissions } from '../src/modules/auth/permissions.ts';
import { runDatabaseTask } from './client.ts';

await runDatabaseTask('DATABASE_URL', async (db) => {
  const { ADMIN_USERNAME, ADMIN_PASSWORD, NODE_ENV } = process.env;
  const admin = await db.userRole.findFirst({ where: { role: 'ADMIN' } });
  if (admin) {
    console.log('An administrator exists already.');
    // Backfill legacy installations only. Do not promote another admin on each deploy.
    if (!await db.userRole.findFirst({ where: { role: 'SUPER_ADMIN' } })) {
      await db.userRole.create({ data: { userId: admin.userId, role: 'SUPER_ADMIN' } });
      console.log('Granted Super Admin to the existing administrator.');
    }
  } else {
    if (!ADMIN_USERNAME || !ADMIN_PASSWORD) {
      throw new DatabaseConfigError('Set ADMIN_USERNAME and ADMIN_PASSWORD to create the first administrator.');
    }
    await db.user.create({
      data: {
        username: ADMIN_USERNAME.toLowerCase(), fullName: 'Quản trị viên', passwordHash: await hash(ADMIN_PASSWORD), status: 'ACTIVE',
        mustChangePassword: NODE_ENV === 'production', roles: { create: [{ role: 'ADMIN' }, { role: 'SUPER_ADMIN' }] },
      },
    });
    console.log('Created the first administrator.');
  }
  if (await db.rolePermission.count() === 0) {
    await db.rolePermission.createMany({
      data: permissions.flatMap((item) => item.roles.map((role) => ({ role, code: item.code }))),
    });
    console.log('Filled the default role permissions.');
  }
});
