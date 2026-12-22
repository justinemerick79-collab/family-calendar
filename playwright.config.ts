import { defineConfig } from '@playwright/test';

const DEMO = 'http://localhost:5181';
export const BUILT = 'http://localhost:5182';

/** Browser tests use the made-up demo data, so they need no sign-in and cannot touch the real calendar. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'node_modules/.cache/playwright',
  fullyParallel: true,
  forbidOnly: true,
  // A test that passes only on the second try is a defect, so there are no retries.
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: DEMO,
    channel: 'chrome',
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
    hasTouch: true,
    actionTimeout: 5000,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'wall', use: { viewport: { width: 3440, height: 1440 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 667 }, isMobile: true } },
  ],
  webServer: [
    { command: 'npx vite --port 5181 --strictPort', url: DEMO },
    { command: 'npm run build && npx vite preview --port 5182 --strictPort', url: BUILT },
  ],
});
