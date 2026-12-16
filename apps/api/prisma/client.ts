import { createPgAdapter, databaseUrl, migrationUrl, type DatabaseVariable } from '../src/db/connection.ts';
import { databaseErrorSummary } from '../src/db/diagnostics.ts';
import { loadEnv } from '../src/env.ts';
import { PrismaClient } from '../src/generated/prisma/client.ts';

loadEnv();

export async function runDatabaseTask(name: DatabaseVariable, work: (db: PrismaClient, url: URL) => Promise<void>) {
  try {
    const url = name === 'MIGRATE_DATABASE_URL' ? migrationUrl() : databaseUrl(name);
    const db = new PrismaClient({ adapter: createPgAdapter(url) });
    try {
      await work(db, url);
    } finally {
      await db.$disconnect();
    }
  } catch (error) {
    console.error(`[${name}] ${databaseErrorSummary(error)}`);
    process.exitCode = 1;
  }
}
