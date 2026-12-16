import { defineConfig } from 'prisma/config';
import { loadEnv } from './src/env.ts';

loadEnv();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations run as the owner of the tables, the API does not.
  datasource: { url: process.env.MIGRATE_DATABASE_URL ?? '' },
});
