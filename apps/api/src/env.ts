import { existsSync } from 'node:fs';

/** Render must never fill missing service settings from a local Docker .env. */
export function loadEnv() {
  if (process.env.RENDER !== 'true' && existsSync('.env')) process.loadEnvFile('.env');
}
