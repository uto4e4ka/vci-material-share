import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

if (existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const env = process.env.TEST_ENV || 'dev';
const isHeadless = process.env.HEADLESS !== 'false';
const isCI = !!process.env.CI;

const urls: Record<string, string> = {
  dev:   'http://localhost:3000',
  qa:    'https://qa.materialshare.example',
  stage: 'https://stage.materialshare.example',
};
const trace = (process.env.PW_TRACE || (isCI ? 'off' : 'on-first-retry')) as
  'off' | 'on' | 'retain-on-failure' | 'on-first-retry';

export default defineConfig({
  testDir: './tests',

  timeout: 30_000,
  expect: { timeout: 15_000 },

  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  failOnFlakyTests: isCI,

  use: {
    baseURL: process.env.BASE_URL || urls[env] || urls.dev,
    headless: isHeadless,
    locale: 'ru-RU',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    screenshot: 'only-on-failure',
    trace,
    video: 'retain-on-failure',
  },

  // Устройства и браузеры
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

  reporter: isCI
    ? [['list'], ['github'], ['html', { outputFolder: 'reports/html', open: 'never' }]]
    : [['list'], ['html', { outputFolder: 'reports/html', open: 'never' }]],
});
