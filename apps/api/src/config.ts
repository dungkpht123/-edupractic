import { databaseUrl } from './db/connection.ts';
import { loadEnv } from './env.ts';

loadEnv();

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See apps/api/.env.example.`);
  return value;
}

export const config = {
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT ?? 3100),
  databaseUrl: databaseUrl('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  storageDir: process.env.STORAGE_DIR ?? './storage',
};
if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET must have at least 32 characters.');
