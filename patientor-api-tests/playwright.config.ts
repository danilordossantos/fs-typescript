import { defineConfig } from '@playwright/test';

// The backend must run with NODE_ENV=test against the test database
// (`npm run start:test` in patientor/backend). Every test resets that
// database, so tests run one at a time.
export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'html',
  use: {
    baseURL: process.env.API_URL ?? 'http://localhost:3001',
    trace: 'on-first-retry',
  },
});
