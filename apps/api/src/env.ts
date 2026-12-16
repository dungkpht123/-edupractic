import { existsSync } from 'node:fs';

/** Reads apps/api/.env. Variables that are already set win, so tests and servers can override it. */
export function loadEnv() {
  if (existsSync('.env')) process.loadEnvFile('.env');
}
