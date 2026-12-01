import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // A few tests race against page/chart animations under parallel load (about 1 in 60 runs).
  // One local retry keeps `npm run verify` dependable; Playwright still reports them as
  // "flaky". Remove once the suite is rewritten without fixed waits and demo-data values.
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Test the production bundle: it is what users run, and unlike the dev server it does not
  // compile modules on first request (which made the first parallel tests time out).
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
