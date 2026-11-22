import { test, expect } from '../../../fixtures/test';
import { hasCredentials, credentialsFor } from '../../../fixtures/sites-users';
import { SitesListPage } from '../../../pages/SitesListPage';

test.describe('Гость (J7, §5.1)', () => {
  test.use({ userRole: 'guest' });

  test('SITE-ROLE-01 [К] прямая ссылка /sites: редирект на вход Keycloak и возврат на /sites после входа', async ({ page }) => {
    await page.goto('/sites');
    await page.waitForURL(/\/protocol\/openid-connect\/auth/);

    const { email, password } = credentialsFor('u1');
    await page.locator('#username').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#kc-login').click();

    await page.waitForURL(/\/sites$/);
    await expect(new SitesListPage(page).section).toBeVisible();
  });
});

test.describe('Администратор (§5.1, §8)', () => {
  test.skip(!hasCredentials('adm'), 'Нет учётки ADM в секретах (ADM_EMAIL / ADM_PASSWORD)');
  test.use({ userRole: 'adm' });

  test('SITE-ROLE-07 [О] прямая ссылка на /sites: «Нет доступа»', async ({ page }) => {
    await page.goto('/sites');
    await expect(page.getByRole('alert')).toHaveText('Нет доступа');
  });

  test('SITE-ROLE-03 [К] в меню нет «Мои площадки», есть «Администрирование»', async ({ page, isMobile }) => {
    test.skip(isMobile, 'На мобильном меню скрыто за кнопкой');
    await page.goto('/sites');
    const menu = page.getByRole('navigation', { name: 'Основное меню' });
    await expect(menu.getByRole('link', { name: 'Администрирование' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Мои площадки' })).toHaveCount(0);
  });
});

test.describe('Заблокированный пользователь (§5.3)', () => {
  test.skip(!hasCredentials('blk'), 'Нет учётки BLK в секретах (BLK_EMAIL / BLK_PASSWORD)');
  test.use({ userRole: 'blk' });

  test('SITE-ROLE-08 [К] вместо раздела страница блокировки, GET /sites → 403', async ({ page, sitesApi }) => {
    await page.goto('/sites');
    await expect(page.getByText('Нет доступа', { exact: true })).toBeVisible();
    await expect(new SitesListPage(page).section).toHaveCount(0);

    expect((await sitesApi.list()).status()).toBe(403);
  });
});
