import { defineConfig, devices } from '@playwright/test';

const env = process.env.TEST_ENV || 'dev';
const isHeadless = process.env.HEADLESS !== 'false';

// Окружения из цели тестирования: DEV → QA → STAGE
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

  // Устройства и браузеры из цели тестирования
  projects: [
    {
      name: 'chromium-desktop',                 // Windows + Chrome
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'edge-desktop',                     // Windows + Edge
      use: { ...devices['Desktop Edge'], channel: 'msedge' },
    },
    {
      name: 'mobile-chrome',                    // Android + Chrome
      use: { ...devices['Pixel 5'] },
    },
  ],

  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
  ],
});