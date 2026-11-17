import { requireEnv } from '../utils/env';

/**
 * Роли раздела «Мои площадки» (см. «Алиасы тестовых данных» в аналитике).
 * Логины и пароли только из переменных окружения (.env локально, Secrets в CI).
 */
export type Role = 'guest' | 'u1' | 'u0' | 'u2' | 'adm' | 'blk';

const prefixes: Record<Exclude<Role, 'guest'>, string> = {
  u1: 'U1',   // пользователь с площадками
  u0: 'U0',   // пользователь без площадок
  u2: 'U2',   // второй участник организации А
  adm: 'ADM', // администратор
  blk: 'BLK', // заблокированный пользователь
};

export function credentialsFor(role: Exclude<Role, 'guest'>): { email: string; password: string } {
  const prefix = prefixes[role];
  return { email: requireEnv(`${prefix}_EMAIL`), password: requireEnv(`${prefix}_PASSWORD`) };
}

export function hasCredentials(role: Exclude<Role, 'guest'>): boolean {
  const prefix = prefixes[role];
  return Boolean(process.env[`${prefix}_EMAIL`] && process.env[`${prefix}_PASSWORD`]);
}
