import { PrismaPg } from '@prisma/adapter-pg';

export type DatabaseVariable = 'DATABASE_URL' | 'MIGRATE_DATABASE_URL';
export class DatabaseConfigError extends Error {}

function renderEndpoint(host: string) {
  if (/^dpg-[a-z0-9-]+\.[a-z0-9-]+-postgres\.render\.com$/i.test(host)) return 'external';
  if (/^dpg-[a-z0-9-]+$/i.test(host)) return 'internal';
  return null;
}

/** Parse before passing to pg. An absent connectionString would silently use PG* or localhost. */
export function databaseUrl(name: DatabaseVariable, env: NodeJS.ProcessEnv = process.env): URL {
  const value = env[name]?.trim();
  if (!value) throw new DatabaseConfigError(`Missing ${name}.`);
  const url = URL.parse(value);
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.username ||
      url.pathname.length < 2 || url.hash || /\s/.test(value)) {
    throw new DatabaseConfigError(`Invalid ${name}. Set the complete PostgreSQL URL without quotes or line breaks.`);
  }
  const params = url.searchParams;
  if (params.has('host') || params.has('user') || params.has('password') || params.has('port')) {
    throw new DatabaseConfigError(`Ambiguous ${name}. Specify the account, host and port only once in the PostgreSQL URL.`);
  }
  if (env.RENDER === 'true' && (!url.password || /^(localhost|127\..*|\[::1\]|0\.0\.0\.0)$/i.test(url.hostname))) {
    throw new DatabaseConfigError(`Invalid ${name} on Render. Copy the connection URL from the database Info page.`);
  }
  const endpoint = renderEndpoint(url.hostname);
  if (endpoint) {
    const mode = params.get('sslmode');
    if (params.has('ssl') || params.getAll('sslmode').length > 1 ||
        (mode && !['require', 'prefer', 'verify-full', 'verify-ca'].includes(mode))) {
      throw new DatabaseConfigError(`Invalid TLS settings in ${name}. Use the original Render Postgres URL.`);
    }
    // Prisma CLI uses libpq-style sslmode. Do not let it fall back to plaintext.
    if (!mode || mode === 'prefer') params.set('sslmode', 'require');
  }
  return url;
}

// An internal hostname and its public FQDN may identify the same Render database.
// The application role and migration owner may legitimately differ.
export function migrationUrl(env: NodeJS.ProcessEnv = process.env) {
  const owner = databaseUrl('MIGRATE_DATABASE_URL', env);
  if (env.DATABASE_URL) {
    const app = databaseUrl('DATABASE_URL', env);
    const schema = (url: URL) => url.searchParams.get('schema') || 'public';
    const renderMismatch = renderEndpoint(owner.hostname) && renderEndpoint(app.hostname) &&
      owner.hostname.split('.')[0] !== app.hostname.split('.')[0];
    if (renderMismatch || owner.pathname !== app.pathname || schema(owner) !== schema(app)) {
      throw new DatabaseConfigError('MIGRATE_DATABASE_URL and DATABASE_URL must target the same database and schema.');
    }
  }
  return owner;
}

export function createPgAdapter(url: URL) {
  const pgUrl = new URL(url);
  const endpoint = renderEndpoint(pgUrl.hostname);
  if (endpoint === 'external') {
    // The public Render endpoint has a trusted certificate. pg defaults to no TLS.
    pgUrl.searchParams.set('sslmode', 'verify-full');
  } else if (endpoint === 'internal' && pgUrl.searchParams.get('sslmode') === 'require') {
    // Only Render's private hostname uses a self-signed certificate. pg 8 otherwise
    // treats "require" as "verify-full". Keep TLS mandatory on the private network.
    pgUrl.searchParams.set('uselibpqcompat', 'true');
  }
  const schema = pgUrl.searchParams.get('schema') || 'public';
  return new PrismaPg({ connectionString: pgUrl.href }, { schema });
}
