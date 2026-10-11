import { defineConfig, devices } from '@playwright/test';

const env = process.env.TEST_ENV || 'dev';
const isHeadless = process.env.HEADLESS !== 'false';

const urls: Record<string, string> = {
  dev:   'http://localhost:8080',
  qa:    'https://qa.materialshare.example',
  stage: 'https://stage.materialshare.example',
};

export default defineConfig({
  testDir: './tests',

  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,

  use: {
    baseURL: urls[env] || urls.dev,
    headless: isHeadless,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'api',
      testMatch: /tests\/api\/.*\.spec\.ts/,
    },
    {
      name: 'chromium-desktop',
      testIgnore: /tests\/api\/.*/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'edge-desktop',
      testIgnore: /tests\/api\/.*/,
      use: { ...devices['Desktop Edge'], channel: 'msedge' },
    },
    {
      name: 'mobile-chrome',
      testIgnore: /tests\/api\/.*/,
      use: { ...devices['Pixel 5'] },
    },
  ],

  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
  ],
});