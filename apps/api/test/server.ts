// Starts the real API on a fresh PostgreSQL database and talks to it over HTTP. Nothing is mocked.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadEnv } from '../src/env.ts';
import { PrismaClient } from '../src/generated/prisma/client.ts';

loadEnv();
const connect = (connectionString: string) => new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const urlFor = (url: string, database: string) => Object.assign(new URL(url), { pathname: `/${database}` }).toString();

export interface Answer { status: number; body: any; headers: Headers }

export class Client {
  token: string | null = null;
  role: string | null = null;
  cookie: string | null = null;
  lang = 'vi';
  private readonly base: string;
  constructor(base: string) {
    this.base = base;
  }

  async call(method: string, url: string, body?: unknown): Promise<Answer> {
    const headers: Record<string, string> = { 'Accept-Language': this.lang };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (this.role) headers['X-Active-Role'] = this.role;
    if (this.cookie) headers.Cookie = this.cookie;
    const isForm = body instanceof FormData;
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
    const response = await fetch(this.base + url, { method, headers, body: isForm ? body : body === undefined ? undefined : JSON.stringify(body) });
    const cookie = response.headers.getSetCookie()[0];
    if (cookie) this.cookie = cookie.split(';')[0]!;
    const isJson = response.headers.get('content-type')?.includes('json');
    return { status: response.status, headers: response.headers, body: isJson ? await response.json() : Buffer.from(await response.arrayBuffer()) };
  }

  /** Fails the test when the answer is an error. */
  private async ok(method: string, url: string, body?: unknown): Promise<any> {
    const answer = await this.call(method, url, body);
    assert.ok(answer.status < 300, `${method} ${url} answered ${answer.status}: ${JSON.stringify(answer.body)}`);
    return answer.body;
  }
  get = (url: string) => this.ok('GET', url);
  post = (url: string, body?: unknown) => this.ok('POST', url, body);
  put = (url: string, body?: unknown) => this.ok('PUT', url, body);
  patch = (url: string, body?: unknown) => this.ok('PATCH', url, body);
  delete = (url: string) => this.ok('DELETE', url);

  /** Fails the test unless the answer has this status, and this code when one is given. Returns the message. */
  async refused(status: number, method: string, url: string, body?: unknown, code?: string): Promise<string> {
    const answer = await this.call(method, url, body);
    assert.equal(answer.status, status, `${method} ${url}: ${JSON.stringify(answer.body)}`);
    if (code) assert.equal(answer.body.code, code);
    return answer.body.message;
  }

  async login(username: string, password: string): Promise<this> {
    const { accessToken, user } = await this.post('/auth/login', { username, password });
    this.token = accessToken;
    this.role = user.roles.length > 1 ? user.roles[0] : null;
    return this;
  }
}

export async function startServer(name: string) {
  const database = `edupractic_test_${name}`;
  const owner = connect(process.env.MIGRATE_DATABASE_URL!);
  await owner.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
  await owner.$executeRawUnsafe(`CREATE DATABASE ${database}`);
  const storage = mkdtempSync(path.join(tmpdir(), 'edupractic-'));
  Object.assign(process.env, {
    DATABASE_URL: urlFor(process.env.DATABASE_URL!, database), MIGRATE_DATABASE_URL: urlFor(process.env.MIGRATE_DATABASE_URL!, database),
    STORAGE_DIR: storage, NODE_ENV: 'test', ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'admin',
  });
  const db = connect(process.env.MIGRATE_DATABASE_URL!);
  // The same preparation as docker/init.sql.
  for (const statement of [
    'CREATE EXTENSION unaccent', 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO edupractic_app',
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO edupractic_app',
  ]) await db.$executeRawUnsafe(statement);
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { stdio: 'pipe' });
  execFileSync(process.execPath, ['prisma/seed.ts'], { stdio: 'pipe' });

  const { createApp } = (await import('../dist/app.js')) as typeof import('../src/app.ts');
  const app = await createApp();
  await app.listen(0, '127.0.0.1');
  const base = `${await app.getUrl()}/api/v1`;

  after(async () => {
    await app.close();
    await db.$disconnect();
    await owner.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await owner.$disconnect();
    rmSync(storage, { recursive: true, force: true });
  });

  const client = () => new Client(base);
  /** Activates an account, replaces the temporary password and signs in, like a real first visit. */
  async function firstVisit(admin: Client, userId: string, username: string): Promise<Client> {
    const { temporaryPassword } = await admin.post(`/users/${userId}/activate`);
    const person = await client().login(username, temporaryPassword);
    await person.post('/auth/change-password', { currentPassword: temporaryPassword, newPassword: PASSWORD });
    return person;
  }
  return { db, base, client, firstVisit, admin: await client().login('admin', 'admin') };
}

export const PASSWORD = 'Kien-Tap-2026!';
const DAY = 86_400_000;
export const dayFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
export const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
