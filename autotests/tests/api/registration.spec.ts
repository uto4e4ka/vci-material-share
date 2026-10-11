import { test, expect } from '@playwright/test';
import { validRegisterPayload } from '../../fixtures/register-factory';
import { uniquePhone, uniqueEmail } from '../../utils/faker';
import { UserResponse, ErrorResponse } from '../../fixtures/register-types';

const REGISTER_ENDPOINT = '/api/v1/auth/register';

test.describe('API: Регистрация пользователя', () => {
  test('REG-001: Успешная регистрация нового пользователя', async ({ request }) => {
    const payload = validRegisterPayload();

    const response = await request.post(REGISTER_ENDPOINT, {
      data: payload,
    });

    expect(response.status()).toBe(201);

    const body: UserResponse = await response.json();

    expect(body.id).toBeTruthy();
    expect(body.keycloakId).toBeTruthy();
    expect(body.email).toBe(payload.email);
    expect(body.phone).toBe(payload.phone);
    expect(body.fullName).toBe(payload.full_name);
    expect(body.companyName).toBe(payload.company_name);
    expect(body.role).toBe(payload.role);

    expect(body).not.toHaveProperty('password');
  });

  test('REG-003: Регистрация с существующим email возвращает 409', async ({ request }) => {
    const payload = validRegisterPayload();

    const first = await request.post(REGISTER_ENDPOINT, { data: payload });
    expect(first.status()).toBe(201);

    const second = await request.post(REGISTER_ENDPOINT, {
      data: { ...payload, phone: uniquePhone() },
    });

    expect(second.status()).toBe(409);

    const error: ErrorResponse = await second.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toContain(payload.email);
  });

  test('REG-003b: Регистрация с существующим phone возвращает 409', async ({ request }) => {
    const payload = validRegisterPayload();

    const first = await request.post(REGISTER_ENDPOINT, { data: payload });
    expect(first.status()).toBe(201);

    const second = await request.post(REGISTER_ENDPOINT, {
      data: { ...payload, email: uniqueEmail() },
    });

    expect(second.status()).toBe(409);

    const error: ErrorResponse = await second.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toContain(payload.phone);
  });

  test('REG-004: Слишком короткий пароль (< 8) возвращает 409', async ({ request }) => {
    const payload = validRegisterPayload({ password: 'Test1!' }); // 6 символов

    const response = await request.post(REGISTER_ENDPOINT, { data: payload });

    expect(response.status()).toBe(409);

    const error: ErrorResponse = await response.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toContain('Password must be between 8 and 67');
  });

  test('REG-004b: Слишком длинный пароль (> 67) возвращает 409', async ({ request }) => {
    const payload = validRegisterPayload({
      password: 'A'.repeat(68),
    });

    const response = await request.post(REGISTER_ENDPOINT, { data: payload });

    expect(response.status()).toBe(409);

    const error: ErrorResponse = await response.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toContain('Password must be between 8 and 67');
  });

  test('REG-007: Email с пробелами по краям', async ({ request }) => {
    const payload = validRegisterPayload({
      email: `  spaced.${Date.now()}@example.com  `,
    });

    const response = await request.post(REGISTER_ENDPOINT, { data: payload });

    expect([201, 400, 409]).toContain(response.status());

    if (response.status() === 201) {
      const body: UserResponse = await response.json();
      expect(body.email).toBeTruthy();
    }
  });

  test('REG-008: Спецсимволы в email корректно обрабатываются', async ({ request }) => {
    const payload = validRegisterPayload({
      email: `qa+special.${Date.now()}@example.com`,
    });

    const response = await request.post(REGISTER_ENDPOINT, { data: payload });

    expect(response.status()).toBe(201);

    const body: UserResponse = await response.json();
    expect(body.email).toBe(payload.email);
  });
});