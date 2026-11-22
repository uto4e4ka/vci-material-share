import { test, expect } from '../../../fixtures/api';
import { UNKNOWN_ID, expectStatus } from '../../../utils/apiAssert';
import type { SitesApi } from '../../../utils/sitesApi';

const OPERATIONS: Array<{ title: string; call: (api: SitesApi) => Promise<import('@playwright/test').APIResponse> }> = [
  { title: 'GET /sites', call: (api) => api.list() },
  { title: 'GET /sites/{id}', call: (api) => api.get(UNKNOWN_ID) },
  { title: 'POST /sites', call: (api) => api.create({ name: 'x', address_text: 'y', location: { lat: 1, lon: 1 } }) },
  { title: 'PATCH /sites/{id}', call: (api) => api.patch(UNKNOWN_ID, { name: 'x' }) },
  { title: 'DELETE /sites/{id}', call: (api) => api.deactivate(UNKNOWN_ID) },
  { title: 'POST /sites/{id}/activate', call: (api) => api.activate(UNKNOWN_ID) },
];

test.describe('Авторизация API', () => {
  for (const { title, call } of OPERATIONS) {
    test(`SITE-ROLE-09 [К] ${title} без токена → 401`, async ({ apiAs }) => {
      await expectStatus(await call(await apiAs('guest')), 401);
    });

    test(`SITE-ROLE-09 [К] ${title} с испорченным токеном → 401`, async ({ apiAs }) => {
      await expectStatus(await call(await apiAs('guest', { cookie: 'ACCESS_TOKEN=garbage.invalid.token' })), 401);
    });
  }

  test('SITE-ROLE-09 [К] пустое значение ACCESS_TOKEN → 401', async ({ apiAs }) => {
    await expectStatus(await (await apiAs('guest', { cookie: 'ACCESS_TOKEN=' })).list(), 401);
  });

  test('SITE-ROLE-09 [О] cookie с другим именем не считается токеном → 401', async ({ apiAs }) => {
    await expectStatus(await (await apiAs('guest', { cookie: 'TOKEN=abc' })).list(), 401);
  });

  test('SITE-ROLE-09 [К] ответ 401 не раскрывает данные площадок', async ({ apiAs }) => {
    const body = await expectStatus(await (await apiAs('guest')).list(), 401);
    expect(body).not.toContain('"items"');
    expect(body).not.toContain('address_text');
  });
});
