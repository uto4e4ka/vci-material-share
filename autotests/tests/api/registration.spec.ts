import { test, expect, request as playwrightRequest } from '@playwright/test';
import {
  UserDto,
  ValidationErrorResponse,
  ConflictErrorResponse,
} from '../../fixtures/register-types';

function requireEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Не задана переменная окружения: ${name}`);
  }

  return value;
}

const API_URL = requireEnv('API_URL');
const KEYCLOAK_URL = requireEnv('KEYCLOAK_URL');
const KC_REALM = requireEnv('KC_REALM');
const KC_CLIENT_ID = requireEnv('KC_CLIENT_ID');

const REGISTER_URL = `${API_URL}/api/v1/auth/register`;

const TEST_PASSWORD = requireEnv('KC_CLIENT_SECRET');
const REGISTER_EMAIL = requireEnv('REG_EMAIL');
const REGISTER_USER_PASSWORD = requireEnv('REG_PASSWORD');

let accessToken: string;

function uniquePhone(): string {
  return `+7${Date.now().toString().slice(-10)}`;
}

async function getAccessToken(): Promise<string> {
  const keycloak = await playwrightRequest.newContext();

  try {
    const response = await keycloak.post(
      `${KEYCLOAK_URL}/realms/${KC_REALM}/protocol/openid-connect/token`,
      {
        form: {
          grant_type: 'password',
          client_id: KC_CLIENT_ID,
          client_secret: TEST_PASSWORD,
          username: REGISTER_EMAIL,
          password: REGISTER_USER_PASSWORD,
        },
      }
    );

    expect(
      response.status(),
      'Keycloak должен выдать токен тестовому пользователю'
    ).toBe(200);

    const body = await response.json();

    expect(body.access_token).toBeTruthy();

    return body.access_token as string;
  } finally {
    await keycloak.dispose();
  }
}

async function createAuthorizedApi() {
  return playwrightRequest.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: {
      Cookie: `ACCESS_TOKEN=${accessToken}`,
    },
  });
}

test.describe('API: Регистрация пользователя', () => {
  // Важно: сначала создаём пользователя, затем проверяем повторную регистрацию.
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    accessToken = await getAccessToken();
  });

  // REG-01: успешная регистрация
  test('REG-01: успешная регистрация пользователя (201 Created)', async () => {
    const api = await createAuthorizedApi();

    const phone = uniquePhone();

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: 'Тестовый Пользователь',
          phone,
        },
      });

      expect(response.status()).toBe(201);

      const body: UserDto = await response.json();

      expect(body.id).toBeTruthy();
      expect(body.keycloak_id).toBeTruthy();
      expect(body.email).toBe(REGISTER_EMAIL);
      expect(body.full_name).toBe('Тестовый Пользователь');
      expect(body.phone).toBe(phone);
      expect(body.is_admin).toBeDefined();
      expect(body.created_at).toBeTruthy();

      // В текущем backend company_name — список организаций.
      expect(Array.isArray(body.company_name)).toBe(true);

      // Пароль и токены не должны возвращаться в ответе регистрации.
      expect(body).not.toHaveProperty('password');
      expect(body).not.toHaveProperty('access_token');
      expect(body).not.toHaveProperty('refresh_token');
    } finally {
      await api.dispose();
    }
  });

  // REG-02: повторная регистрация того же Keycloak-пользователя
  test('REG-02: повторная регистрация возвращает 409 Conflict', async () => {
    const api = await createAuthorizedApi();

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: 'Повторный Пользователь',
          phone: uniquePhone(),
        },
      });

      expect(response.status()).toBe(409);

      const body: ConflictErrorResponse = await response.json();

      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.message).toContain('User already registered');
    } finally {
      await api.dispose();
    }
  });

  // REG-03: запрос без JWT
  test('REG-03: регистрация без JWT возвращает 401', async () => {
    const api = await playwrightRequest.newContext({
      baseURL: API_URL,
    });

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: 'Гость',
          phone: uniquePhone(),
        },
      });

      expect(response.status()).toBe(401);
    } finally {
      await api.dispose();
    }
  });

  // REG-04: пустое имя
  test('REG-04: пустое полное имя возвращает 400', async () => {
    const api = await createAuthorizedApi();

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: '',
          phone: uniquePhone(),
        },
      });

      expect(response.status()).toBe(400);

      const body: ValidationErrorResponse = await response.json();

      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.fields.fullName).toBeTruthy();
    } finally {
      await api.dispose();
    }
  });

  // REG-05: имя только из пробелов
  test('REG-05: имя из пробелов возвращает 400', async () => {
    const api = await createAuthorizedApi();

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: '     ',
          phone: uniquePhone(),
        },
      });

      expect(response.status()).toBe(400);

      const body: ValidationErrorResponse = await response.json();

      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.fields.fullName).toBeTruthy();
    } finally {
      await api.dispose();
    }
  });

  // REG-06: пустой телефон
  test('REG-06: пустой телефон возвращает 400', async () => {
    const api = await createAuthorizedApi();

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: 'Тестовый Пользователь',
          phone: '',
        },
      });

      expect(response.status()).toBe(400);

      const body: ValidationErrorResponse = await response.json();

      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.fields.phone).toBeTruthy();
    } finally {
      await api.dispose();
    }
  });

  // REG-07: некорректный телефон
  test('REG-07: телефон с буквами возвращает 400', async () => {
    const api = await createAuthorizedApi();

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: 'Тестовый Пользователь',
          phone: 'abc12345',
        },
      });

      expect(response.status()).toBe(400);

      const body: ValidationErrorResponse = await response.json();

      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.fields.phone).toBeTruthy();
    } finally {
      await api.dispose();
    }
  });

  // REG-08: слишком короткий телефон
  test('REG-08: телефон короче 7 символов возвращает 400', async () => {
    const api = await createAuthorizedApi();

    try {
      const response = await api.post('/api/v1/auth/register', {
        data: {
          full_name: 'Тестовый Пользователь',
          phone: '123456',
        },
      });

      expect(response.status()).toBe(400);

      const body: ValidationErrorResponse = await response.json();

      expect(body.error).toBe('VALIDATION_ERROR');
      expect(body.fields.phone).toBeTruthy();
    } finally {
      await api.dispose();
    }
  });
});