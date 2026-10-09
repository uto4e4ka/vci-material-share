/**
 * Тестовые пользователи по ролям из цели тестирования MaterialShare.
 * Пароли берём из переменных окружения (.env) — не хардкодим.
 */

export const users = {
  guest: {
    role: 'Guest',
    // Guest — неавторизованный, креды не нужны
  },
  b2c: {
    role: 'B2C',
    email: process.env.B2C_EMAIL || 'b2c@example.com',
    password: process.env.B2C_PASSWORD || 'test-password',
  },
  b2b: {
    role: 'B2B',
    email: process.env.B2B_EMAIL || 'b2b@example.com',
    password: process.env.B2B_PASSWORD || 'test-password',
  },
  admin: {
    role: 'Admin',
    email: process.env.ADMIN_EMAIL || 'admin@example.com',
    password: process.env.ADMIN_PASSWORD || 'test-password',
  },
} as const;

export type UserRole = keyof typeof users;
