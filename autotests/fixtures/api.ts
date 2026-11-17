import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { SitesApi, SiteTracker } from '../utils/sitesApi';
import { getAccessToken } from '../utils/keycloak';
import type { Role } from './sites-users';

interface ApiFixtures {
  /** API-клиент от имени роли. cookie: подставить произвольное значение Cookie (негативные проверки токена). */
  apiAs: (role: Role, options?: { cookie?: string }) => Promise<SitesApi>;
  /** U1: пользователь с площадками. */
  api: SitesApi;
  /** Деактивирует созданные тестом площадки после теста (только имена на AUTO_PREFIX). */
  tracker: SiteTracker;
}

/**
 * API-тесты без браузера. Запросы идут на BASE_URL (фронтенд проксирует /api),
 * либо напрямую на бэкенд, если задан API_URL. Токен передаётся в Cookie ACCESS_TOKEN, как делает приложение.
 */
export const test = base.extend<ApiFixtures>({
  apiAs: async ({ playwright, baseURL }, use) => {
    const contexts: APIRequestContext[] = [];
    await use(async (role, options) => {
      const headers: Record<string, string> = {};
      if (options?.cookie !== undefined) headers.Cookie = options.cookie;
      else if (role !== 'guest') headers.Cookie = `ACCESS_TOKEN=${await getAccessToken(role)}`;
      const context = await playwright.request.newContext({
        baseURL: process.env.API_URL || baseURL,
        extraHTTPHeaders: headers,
      });
      contexts.push(context);
      return new SitesApi(context);
    });
    await Promise.all(contexts.map((context) => context.dispose()));
  },

  api: async ({ apiAs }, use) => {
    await use(await apiAs('u1'));
  },

  tracker: async ({ api }, use) => {
    const tracker = new SiteTracker();
    await use(tracker);
    await tracker.cleanup(api);
  },
});

export { expect };
