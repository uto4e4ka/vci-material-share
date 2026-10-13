import { test, expect } from '@playwright/test';
import { RegisterResponse, ValidationErrorResponse, ConflictErrorResponse, InvalidEnumErrorResponse } from '../../fixtures/register-types';

const BASE = '/api/v1/auth/register';

const COMPANY_NAME = 'ООО Тестовая Компания';

function uniqueEmail(prefix = 'test'): string {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 10000)}@example.com`;
}

function uniquePhone(): string {
  return `+79${Date.now().toString().slice(-9)}`;
}

function formattedPhone(): string {
  const digits = Date.now().toString().slice(-10);
  return `+7 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`;
}

test.describe('API: Регистрация пользователя', () => {

  // ПОЗИТИВНЫЕ

  test('REG-01: успешная регистрация пользователя (201 Created)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        company_name: COMPANY_NAME,
        role: 'BUYER',
      },
    });

    expect(r.status()).toBe(201);

    const body: RegisterResponse = await r.json();
    expect(body.access_token).toBeTruthy();
    expect(body.refresh_token).toBeTruthy();
    expect(body.user).toBeTruthy();
    expect(body.user.email).toBe(email);
    expect(body.user.phone).toBe(phone);
    expect(body.user.id).toBeTruthy();
    expect(body.user.keycloak_id).toBeTruthy();
    expect(body.user.company_name).toBe(COMPANY_NAME);
    expect(body.user.role.toLowerCase()).toBe('buyer');
    expect(body.user).not.toHaveProperty('password');
  });

  test('REG-06: пароль ровно 8 символов (201 Created)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: '12345678',
        full_name: 'John Doe',
        phone,
        company_name: COMPANY_NAME,
        role: 'BUYER',
      },
    });

    expect(r.status()).toBe(201);

    const body: RegisterResponse = await r.json();
    expect(body.user.email).toBe(email);
    expect(body.user.phone).toBe(phone);
    expect(body.user.company_name).toBe(COMPANY_NAME);
  });

  test('REG-07: пароль 9 символов (201 Created)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: '123456789',
        full_name: 'John Doe',
        phone,
        company_name: COMPANY_NAME,
        role: 'SELLER',
      },
    });

    expect(r.status()).toBe(201);

    const body: RegisterResponse = await r.json();
    expect(body.user.email).toBe(email);
    expect(body.user.phone).toBe(phone);
    expect(body.user.company_name).toBe(COMPANY_NAME);
    expect(body.user.role.toLowerCase()).toBe('seller');
  });

  test('REG-18: email с TLD из 2 букв (201 Created)', async ({ request }) => {
    const email = `test-${Date.now()}@example.co`;
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'BUYER',
      },
    });
    expect(r.status()).toBe(201);

    const body: RegisterResponse = await r.json();
    expect(body.user.email).toBe(email);
    expect(body.user.phone).toBe(phone);
  });

  test('REG-20: телефон без плюса (201 Created)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = `89${Date.now().toString().slice(-9)}`;

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'BOTH',
      },
    });
    expect(r.status()).toBe(201);

    const body: RegisterResponse = await r.json();
    expect(body.user.email).toBe(email);
    expect(body.user.phone).toBe(phone);
  });

  test('REG-23: телефон со скобками, пробелами и дефисами (201 Created)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = formattedPhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        company_name: COMPANY_NAME,
        role: 'BUYER',
      },
    });
    expect(r.status()).toBe(201);

    const body: RegisterResponse = await r.json();
    expect(body.user.email).toBe(email);
    expect(body.user.phone).toBe(phone);
    expect(body.user.company_name).toBe(COMPANY_NAME);
  });

  // НЕГАТИВНЫЕ
  test('REG-02: дубликат email (409 Conflict)', async ({ request }) => {
    const email = uniqueEmail('dup');
    const phone1 = uniquePhone();
    const phone2 = uniquePhone();

    const first = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone: phone1,
        role: 'BUYER',
      },
    });
    expect(first.status()).toBe(201);

    const second = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone: phone2,
        role: 'BUYER',
      },
    });

    expect(second.status()).toBe(409);

    const body: ConflictErrorResponse = await second.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.message).toContain(email);
  });

  test('REG-03: дубликат телефона (409 Conflict)', async ({ request }) => {
    const email1 = uniqueEmail();
    const email2 = uniqueEmail();
    const phone = uniquePhone();

    const first = await request.post(BASE, {
      data: {
        email: email1,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'BUYER',
      },
    });
    expect(first.status()).toBe(201);

    const second = await request.post(BASE, {
      data: {
        email: email2,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'SELLER',
      },
    });

    expect(second.status()).toBe(409);

    const body: ConflictErrorResponse = await second.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.message).toContain(phone);
  });

  test('REG-04: короткий пароль (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: '1234567',
        full_name: 'John Doe',
        phone,
        role: 'BOTH',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.password).toBeTruthy();
  });


  test('REG-05: невалидный email (400 Bad Request)', async ({ request }) => {
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email: 'not-an-email.com',
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'SELLER',
      },
    });

    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.email).toBeTruthy();
  });

  test('REG-08: длинный пароль (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'A'.repeat(68),
        full_name: 'John Doe',
        phone,
        role: 'BOTH',
      },
    });

    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.password).toBeTruthy();
  });

  test('REG-09: невалидная роль (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'SUPERUSER',
      },
    });

    expect(r.status()).toBe(400);

    const body: InvalidEnumErrorResponse = await r.json();
    expect(body.error).toBe('INVALID_ENUM_VALUE');
    expect(body.message).toContain('SUPERUSER');
  });

  test('REG-10: пустое полное имя (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: '',
        phone,
        role: 'BOTH',
      },
    });

    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.fullName).toBeTruthy();
  });

  test('REG-11: пустой телефон (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone: '',
        role: 'BUYER',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.phone).toBeTruthy();
  });

  test('REG-12: пустой email (400 Bad Request)', async ({ request }) => {
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email: '',
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'SELLER',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.email).toBeTruthy();
  });

  test('REG-13: пустой пароль', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: '',
        full_name: 'John Doe',
        phone,
        role: 'BUYER',
      },
    });

    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.password).toBeTruthy();
  });

  test('REG-14: email без . перед доменной зоной (400 Bad Request)', async ({ request }) => {
    const email = `test-${Date.now()}@examplecom`;
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'BOTH',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.email).toBeTruthy();
  });

  test('REG-15: email без локальной части (400 Bad Request)', async ({ request }) => {
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email: '@example.com',
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'BUYER',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.email).toBeTruthy();
  });

  test('REG-16: email с TLD из 1 буквы (400 Bad Request)', async ({ request }) => {
    const email = `test-${Date.now()}@example.c`;
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'SELLER',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.fields.email).toBeTruthy();
  });

  test('REG-17: email с пробелом в середине (400 Bad Request)', async ({ request }) => {
    const phone = uniquePhone();

    const r = await request.post(BASE, {
      data: {
        email: 'test user@example.com',
        password: 'Test@505!',
        full_name: 'John Doe',
        phone,
        role: 'BUYER',
      },
    });

    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.fields.email).toBeTruthy();
  });
  test('REG-19: буквы в телефоне (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail();

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone: 'abc12345',
        role: 'BUYER',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(body.fields.phone).toBeTruthy();
  });

  test('REG-21: телефон из 6 цифр (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail('qa.phone');

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone: '123456',
        role: 'BOTH',
      },
    });

    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.fields.phone).toBeTruthy();
  });

  test('REG-22: длинный телефон (21 цифра) (400 Bad Request)', async ({ request }) => {
    const email = uniqueEmail('qa.phone');

    const r = await request.post(BASE, {
      data: {
        email,
        password: 'Test@505!',
        full_name: 'John Doe',
        phone: '123456789012345678901',
        role: 'BUYER',
      },
    });
    expect(r.status()).toBe(400);

    const body: ValidationErrorResponse = await r.json();
    expect(body.fields.phone).toBeTruthy();
  });

});