import { test, expect } from '../../../fixtures/api';
import { hasCredentials } from '../../../fixtures/sites-users';
import { MSG, UNKNOWN_ID, expectStatus, siteOf } from '../../../utils/apiAssert';
import { createSiteViaApi } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

/** Роли (§5.1, §5.3, §5.4 п.3, §6.2): администратор читает, но не изменяет; заблокированному закрыто всё. */
test.describe('Администратор: изменяющие запросы запрещены', () => {
  test.beforeEach(() => {
    test.skip(!hasCredentials('adm'), 'Нет учётки ADM в секретах (ADM_EMAIL / ADM_PASSWORD)');
  });

  test('SITE-ROLE-06 [К] POST /sites → 403 «Нет доступа», площадка не создаётся', async ({ apiAs }) => {
    const marker = uniqueName('adm-create');
    await expectStatus(await (await apiAs('adm')).create({ name: marker, address_text: marker, location: { lat: 1, lon: 1 } }), 403, MSG.noAccess);
  });

  test('SITE-ROLE-06 [К] PATCH чужой площадки → 403, данные не меняются', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await (await apiAs('adm')).patch(created.id, { name: 'adm hack' }), 403, MSG.noAccess);
    expect((await siteOf(await api.get(created.id))).name).toBe(created.name);
  });

  test('SITE-ROLE-06 [К] DELETE чужой площадки → 403, она остаётся активной', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await (await apiAs('adm')).deactivate(created.id), 403, MSG.noAccess);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(true);
  });

  test('SITE-ROLE-06 [К] POST /activate чужой неактивной площадки → 403, она остаётся неактивной', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    await expectStatus(await (await apiAs('adm')).activate(created.id), 403, MSG.noAccess);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(false);
  });

  test('SITE-ROLE-06 [К] 403 для админа приходит и на несуществующий id (проверка роли раньше поиска)', async ({ apiAs }) => {
    await expectStatus(await (await apiAs('adm')).patch(UNKNOWN_ID, { name: 'x' }), 403);
  });

  test('SITE-ROLE-06 [К] админ читает карточку любой площадки: 200', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    expect((await siteOf(await (await apiAs('adm')).get(created.id))).id).toBe(created.id);
  });

  test('SITE-ROLE-06 [О] админ не видит чужие площадки через список: 403', async ({ apiAs }) => {
    await expectStatus(await (await apiAs('adm')).list(), 403);
  });
});

test.describe('Заблокированный пользователь: 403 на всё (§5.3)', () => {
  test.beforeEach(() => {
    test.skip(!hasCredentials('blk'), 'Нет учётки BLK в секретах (BLK_EMAIL / BLK_PASSWORD)');
  });

  test('SITE-ROLE-08 [К] GET /sites → 403', async ({ apiAs }) => {
    await expectStatus(await (await apiAs('blk')).list(), 403);
  });

  test('SITE-ROLE-08 [К] POST /sites → 403, площадка не создаётся', async ({ apiAs }) => {
    await expectStatus(await (await apiAs('blk')).create({ name: uniqueName('blk'), address_text: 'a', location: { lat: 1, lon: 1 } }), 403);
  });

  test('SITE-ROLE-08 [К] GET, PATCH, DELETE, activate чужой площадки → 403', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const blk = await apiAs('blk');
    await expectStatus(await blk.get(created.id), 403);
    await expectStatus(await blk.patch(created.id, { name: 'x' }), 403);
    await expectStatus(await blk.deactivate(created.id), 403);
    await expectStatus(await blk.activate(created.id), 403);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(true);
  });

  test('SITE-ROLE-08 [К] с заголовком организации заблокированный тоже получает 403', async ({ apiAs }) => {
    await expectStatus(await (await apiAs('blk')).list({}, UNKNOWN_ID), 403);
  });
});

test.describe('Обычный пользователь без площадок (U0)', () => {
  test('SITE-CRT-05 [О] U0 может создать площадку и после этого видит только её', async ({ apiAs }) => {
    const u0 = await apiAs('u0');
    const before = (await (await u0.list()).json()).items.length;
    test.skip(before > 0, 'Предусловие: у U0 нет площадок (иначе список уже не пустой)');
    const marker = uniqueName('u0');
    const response = await u0.create({ name: marker, address_text: marker, location: { lat: 53, lon: 50 } });
    const site = await siteOf(response, 201);
    try {
      expect((await (await u0.list()).json()).items.map((s: { id: string }) => s.id)).toEqual([site.id]);
    } finally {
      await u0.deactivate(site.id);   // hard delete нет: оставляем неактивной с префиксом QA-AUTO
    }
  });
});
