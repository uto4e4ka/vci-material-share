import { test as base, expect } from '@playwright/test';
import { SitesApi, SiteTracker } from '../utils/sitesApi';
import { storageStateFor } from '../utils/session';
import type { Role } from './sites-users';

interface Fixtures {
  /** Под какой ролью открыт браузер. Задаётся через test.use({ userRole: 'u0' }). */
  userRole: Role;
  /** API-клиент с той же сессией, что у страницы. */
  sitesApi: SitesApi;
  /** Деактивирует созданные тестом площадки после теста. */
  tracker: SiteTracker;
}

export const test = base.extend<Fixtures>({
  userRole: ['u1', { option: true }],

  // Авторизованная сессия подставляется в cookie до открытия страницы.
  storageState: async ({ userRole, baseURL }, use) => {
    if (userRole === 'guest') {
      await use(undefined);
      return;
    }
    await use(await storageStateFor(userRole, baseURL!));
  },

  sitesApi: async ({ context }, use) => {
    await use(new SitesApi(context.request));
  },

  tracker: async ({ sitesApi }, use) => {
    const tracker = new SiteTracker();
    await use(tracker);
    await tracker.cleanup(sitesApi);
  },
});

export { expect };
