import { DatabaseConfigError } from './connection.ts';

// Never log a raw driver error. Its message, cause, or input can include credentials.
export function databaseErrorSummary(error: unknown): string {
  if (error instanceof DatabaseConfigError) return error.message;
  const failure = error as {
    code?: string;
    meta?: { driverAdapterError?: { cause?: { originalCode?: string; originalMessage?: string } } };
  } | null;
  if (failure?.code === 'EACCES' || failure?.code === 'EPERM') return 'Network or filesystem access denied by the host.';
  const cause = failure?.meta?.driverAdapterError?.cause;
  const prisma = /^P\d{4}$/.test(failure?.code ?? '') ? failure?.code : undefined;
  const state = /^[0-9A-Z]{5}$/.test(cause?.originalCode ?? '') ? cause?.originalCode : undefined;
  const codes = [prisma, state && `SQLSTATE ${state}`].filter(Boolean).join(' ') || 'Database error';
  if (state === '28000' || prisma === 'P1010') {
    const reason = cause?.originalMessage ?? '';
    if (/no encryption|SSL off|(?:SSL|TLS).*(?:required|must|enable)|requires? (?:SSL|TLS)|insecure connection/i.test(reason)) {
      return `${codes} - Server requires TLS. Check the Render endpoint and SSL settings.`;
    }
    return `${codes} - Server refused the connection. Check endpoint, access rules, role and TLS.`;
  }
  if (state === '42501') return `${codes} - Insufficient PostgreSQL privileges. Check database, schema and table grants.`;
  if (prisma === 'P1000') return `${codes} - Authentication failed. Check the configured credentials.`;
  if (prisma === 'P1011') return `${codes} - TLS handshake failed. Check hostname and certificate.`;
  if (prisma === 'P1001') return `${codes} - Database unreachable. Check host, port and region.`;
  return codes;
}
