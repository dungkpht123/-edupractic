import { defineConfig } from 'prisma/config';
import { migrationUrl } from './src/db/connection.ts';
import { loadEnv } from './src/env.ts';

loadEnv();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Generation needs no credentials. Deploy requires an explicit migration account.
  datasource: process.env.MIGRATE_DATABASE_URL ? { url: migrationUrl().href } : undefined,
});
