import { test, expect } from '@playwright/test';

test('Базовый тест: инфраструктура автотестов работает', async ({ request }) => {
  // TODO: заменить на реальный health-эндпоинт бэкенда, например:
  // const response = await request.get('/health');
  // expect(response.ok()).toBeTruthy();
  expect(true).toBe(true);
});
