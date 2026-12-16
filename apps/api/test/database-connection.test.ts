import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createPgAdapter, databaseUrl, migrationUrl } from '../src/db/connection.ts';
import { databaseErrorSummary } from '../src/db/diagnostics.ts';
import { PrismaClient } from '../src/generated/prisma/client.ts';

const internal = 'dpg-example-a';
const external = `${internal}.singapore-postgres.render.com`;
const address = (host: string, user = 'app') => `postgresql://${user}:fixture@${host}/school`;
const service = { RENDER: 'true', DATABASE_URL: address(external), MIGRATE_DATABASE_URL: address(internal, 'owner') };

test('the CLI and runtime can use distinct roles for the same Render database', () => {
  const owner = migrationUrl(service);
  assert.equal(owner.username, 'owner');
  assert.equal(owner.searchParams.get('sslmode'), 'require');
  assert.equal(databaseUrl('DATABASE_URL', service).username, 'app');
  assert.throws(() => migrationUrl({ ...service, DATABASE_URL: address('dpg-other-a') }), /same database/);
  assert.throws(() => migrationUrl({ ...service, DATABASE_URL: address(external) + '?schema=other' }), /same database/);
  assert.throws(() => databaseUrl('DATABASE_URL', { MIGRATE_DATABASE_URL: service.MIGRATE_DATABASE_URL }), /Missing DATABASE_URL/);
});

test('invalid settings are rejected without including the supplied value', () => {
  for (const value of ['fixture', address('127.0.0.1'), address(external) + '?sslmode=disable', address(external) + '?host=localhost']) {
    assert.throws(() => databaseUrl('DATABASE_URL', { ...service, DATABASE_URL: value }), (error) =>
      error instanceof Error && error.message.includes('DATABASE_URL') && !error.message.includes('fixture'));
  }
});

test('the installed pg driver uses TLS on Render and preserves the local Docker settings', async () => {
  // Inspect the effective client options without starting a network connection.
  const { Client } = createRequire(import.meta.resolve('@prisma/adapter-pg'))('pg');
  for (const host of [external, internal, '127.0.0.1']) {
    const url = databaseUrl('DATABASE_URL', { DATABASE_URL: address(host) + '?schema=school' });
    const adapter = await createPgAdapter(url).connect();
    try {
      const pool = adapter.underlyingDriver();
      assert.equal(adapter.getConnectionInfo().schemaName, 'school');
      if (host === '127.0.0.1') {
        assert.equal(new URL(pool.options.connectionString!).searchParams.has('sslmode'), false);
      } else {
        const client = new Client(pool.options);
        assert.ok(client.ssl);
        assert.equal(client.ssl.rejectUnauthorized === false, host === internal);
      }
    } finally {
      await adapter.dispose();
    }
  }
});

test('Prisma 7 distinguishes connection rejection from a table privilege error without logging driver text', async (t) => {
  for (const [code, message, expected] of [
    ['28000', 'SSL/TLS required', /P1010 SQLSTATE 28000 .*requires TLS/],
    ['42501', 'permission denied for table', /SQLSTATE 42501 .*privileges/],
    ['28P01', 'password authentication failed', /P1000 SQLSTATE 28P01/],
  ] as const) {
    const adapter = createPgAdapter(databaseUrl('DATABASE_URL', service));
    const driver = await adapter.connect();
    t.mock.method(adapter, 'connect', async () => driver);
    t.mock.method(driver.underlyingDriver(), 'query', async () => {
      throw Object.assign(new Error(`${message} ${service.DATABASE_URL}`), { code, severity: 'FATAL' });
    });
    const db = new PrismaClient({ adapter });
    try {
      await assert.rejects(async () => db.userRole.findFirst({ where: { role: 'ADMIN' } }), (error) => {
        const diagnostic = databaseErrorSummary(error);
        assert.match(diagnostic, expected);
        assert.doesNotMatch(diagnostic, /fixture|postgresql:|example-a/);
        return true;
      });
    } finally {
      await db.$disconnect();
    }
  }
});
