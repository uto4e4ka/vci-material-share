import { test, expect } from '@playwright/test';

function uniqueEmail(prefix = 'auth'): string {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 10000)}@example.com`;
}

function uniquePhone(): string {
  return `+79${Date.now().toString().slice(-9)}`;
}

const KEYCLOAK_BASE_URL = process.env.KEYCLOAK_BASE_URL || 'http://localhost:8081';
const KEYCLOAK_REALM = process.env.KEYCLOAK_REALM || 'material-share';
const KEYCLOAK_CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID || 'spring-backend';
const KEYCLOAK_CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET || 'OiFR2hKyV1gz8681B0Q20Kyi5Y3TxuMY';

const TOKEN_ENDPOINT = `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
const REGISTER_ENDPOINT = '/api/v1/auth/register';

async function login(request: any, username: string, password: string) {
  return request.post(TOKEN_ENDPOINT, {
    form: {
      grant_type: 'password',
      client_id: KEYCLOAK_CLIENT_ID,
      client_secret: KEYCLOAK_CLIENT_SECRET,
      username,
      password,
    },
  });
}

async function registerUser(request: any, email: string, phone: string, password: string) {
  return request.post(REGISTER_ENDPOINT, {
    data: {
      email,
      password,
      full_name: 'Test User',
      phone,
      role: 'BUYER',
    },
  });
}

test.describe('API: Авторизация — выдача токенов', () => {

  test('AUTH-01: успешный логин выдаёт access_token и refresh_token', async ({ request }) => {
    const email = uniqueEmail();
    const phone = uniquePhone();
    const password = 'Test1234!';

    const reg = await registerUser(request, email, phone, password);
    expect(reg.status()).toBe(201);

    const r = await login(request, email, password);
    expect(r.status()).toBe(200);

    const body = await r.json();

    expect(body.access_token).toBeTruthy();
    expect(body.refresh_token).toBeTruthy();
    expect(body.token_type).toBe('Bearer');
    expect(body.expires_in).toBeGreaterThan(0);
    expect(body.refresh_expires_in).toBeGreaterThan(0);

    expect(body.access_token.split('.')).toHaveLength(3);
    expect(body.refresh_token.split('.')).toHaveLength(3);
  });

});