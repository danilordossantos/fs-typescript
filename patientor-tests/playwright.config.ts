import { defineConfig, devices } from '@playwright/test';

// Needs the backend running with NODE_ENV=test against the test database
// (`npm run start:test` in patientor/backend) and the frontend on port 5173.
// Every test resets that database, so tests run one at a time.

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
