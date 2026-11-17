import { Page } from '@playwright/test';
import { users, UserRole } from '../fixtures/users';

/**
 * Логинит пользователя под указанной ролью.
 * Для Guest — ничего не делает (неавторизованный).
 */
export async function loginAs(page: Page, role: UserRole): Promise<void> {
  if (role === 'guest') {
    return; // Guest не логинится
  }

  const user = users[role];

  await page.goto('/login');
  await page.getByLabel(/email|логин/i).fill(user.email!);
  await page.getByLabel(/пароль|password/i).fill(user.password!);
  await page.getByRole('button', { name: /войти|login/i }).click();

  // Ждём редирект после логина
  await page.waitForURL((url) => !url.pathname.includes('/login'));
}
