import { APIRequestContext, expect, request as pw } from '@playwright/test';
import { randomInt } from 'crypto';

export const API_BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:8080';

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Не задана переменная окружения ${name}`);
  return v;
}

export const newApi = () => pw.newContext({ baseURL: API_BASE_URL });

export const uniqueEmail = (prefix = 'sec') => `${prefix}.${Date.now()}.${randomInt(1_000_000)}@example.com`;
export const uniquePhone = () => `+79${randomInt(1_000_000_000).toString().padStart(9, '0')}`;

export interface TestUser { id: string; email: string; token: string }

export async function registerUser(api: APIRequestContext, role = 'BOTH'): Promise<TestUser> {
  const email = uniqueEmail();
  const r = await api.post('/api/v1/auth/register', {
    data: {
      email,
      password: requireEnv('TEST_USER_PASSWORD'),
      full_name: 'Security Tester',
      phone: uniquePhone(),
      role,
    },
  });
  expect(r.status(), 'регистрация тестового пользователя').toBe(201);
  const body = await r.json();
  return { id: body.user.id, email, token: body.access_token };
}


export const authHeaders = (token: string) => ({
  Cookie: `ACCESS_TOKEN=${token}`,
  Authorization: `Bearer ${token}`,
});

export const tinyJpeg = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=',
  'base64',
);