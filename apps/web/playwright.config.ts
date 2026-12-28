import { defineConfig, devices } from '@playwright/test';

// Fixed on purpose: apps/api/.env may point at the hosted database, and these tests must never reach it.
// docker/init.sql creates edupractic_test on the local server.
const server = '127.0.0.1:5432/edupractic_test';
const apiEnv = {
  NODE_ENV: 'development',
  RENDER: 'false',
  PORT: '3100',
  DATABASE_URL: `postgresql://edupractic_app:edupractic_app@${server}`,
  MIGRATE_DATABASE_URL: `postgresql://edupractic:edupractic@${server}`,
  JWT_SECRET: 'e2e-only-secret-that-is-longer-than-32-characters',
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'admin',
};

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure', actionTimeout: 10_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm db:migrate && node dist/main.js',
      cwd: '../api',
      env: apiEnv,
      url: 'http://127.0.0.1:3100/api/v1/health',
      timeout: 120_000,
      // A running dev API may use another database, so it is never reused.
      reuseExistingServer: false,
    },
    { command: 'pnpm dev --strictPort', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI },
  ],
});
