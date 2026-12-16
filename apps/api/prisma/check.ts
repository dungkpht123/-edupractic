import { DatabaseConfigError } from '../src/db/connection.ts';
import { runDatabaseTask } from './client.ts';

// Exercise the same driver and seed queries for both accounts, without running migrations or seed.
for (const name of ['MIGRATE_DATABASE_URL', 'DATABASE_URL'] as const) {
  await runDatabaseTask(name, async (db, url) => {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const [session] = await tx.$queryRaw<{ database: string; username: string; tls: boolean }[]>`
        SELECT current_database() AS database, current_user AS username,
               (SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()) AS tls
      `;
      if (session.database !== decodeURIComponent(url.pathname.slice(1)) || session.username !== decodeURIComponent(url.username)) {
        throw new DatabaseConfigError('Connected database or role differs from the configured URL.');
      }
      console.log(`[${name}] Connected. TLS=${session.tls}. Database and role match configuration.`);
      await tx.userRole.findFirst({ where: { role: 'ADMIN' } });
      await tx.rolePermission.findFirst();
      console.log(`[${name}] Read user_roles and role_permissions OK.`);
    }, { maxWait: 15_000, timeout: 30_000 });
  });
}
