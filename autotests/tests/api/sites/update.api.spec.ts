import { test, expect } from '../../../fixtures/api';
import { MSG, expectStatus, siteOf, UNKNOWN_ID } from '../../../utils/apiAssert';
import { createSiteViaApi } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

const ORG_A_ID = process.env.ORG_A_ID;

test.describe('PATCH /sites/{id}: изменяемые поля (§7.2, BR-02, BR-05, BR-06)', () => {
  test('SITE-EDT-01 [К] правка name: 200, остальные поля и статус не меняются', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const newName = uniqueName('renamed');
    tracker.trackName(newName);

    const site = await siteOf(await api.patch(created.id, { name: newName }));
    expect(site.name).toBe(newName);
    expect(site.address_text).toBe(created.address_text);
    expect(site.location).toEqual(created.location);
    expect(site.is_active).toBe(true);
    expect(site.id).toBe(created.id);
  });

  test('SITE-EDT-02 [О] правка address_text: 200', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.patch(created.id, { address_text: 'ул. Тестовая, 22' }));
    expect(site.address_text).toBe('ул. Тестовая, 22');
    expect(site.name).toBe(created.name);
  });

  test('SITE-EDT-03 [К] смена location без активных сделок: 200, координаты обновились', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.patch(created.id, { location: { lat: 53.2, lon: 50.2 } }));
    expect(site.location).toEqual({ lat: 53.2, lon: 50.2 });
  });

  test('SITE-EDT-03 [К] после PATCH GET отдаёт новые значения (изменения сохранены)', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const newName = uniqueName('persist');
    tracker.trackName(newName);
    await siteOf(await api.patch(created.id, { name: newName, address_text: 'ул. Новая, 5', location: { lat: 54, lon: 51 } }));

    const stored = await siteOf(await api.get(created.id));
    expect(stored.name).toBe(newName);
    expect(stored.address_text).toBe('ул. Новая, 5');
    expect(stored.location).toEqual({ lat: 54, lon: 51 });
  });

  test('SITE-EDT-01 [О] все три поля одним запросом', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const newName = uniqueName('all-fields');
    tracker.trackName(newName);
    const site = await siteOf(await api.patch(created.id, { name: newName, address_text: 'ул. Все, 3', location: { lat: 55, lon: 52 } }));
    expect([site.name, site.address_text, site.location]).toEqual([newName, 'ул. Все, 3', { lat: 55, lon: 52 }]);
  });

  test('SITE-EDT-01 [О] пустое тело {}: 200, ничего не меняется', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.patch(created.id, {}));
    expect([site.name, site.address_text, site.location, site.is_active]).toEqual([created.name, created.address_text, created.location, true]);
  });

  test('SITE-EDT-01 [О] location: null считается «не передано»: координаты не меняются', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const response = await api.patch(created.id, { location: null });
    expect(response.status()).toBeLessThan(500);
    const stored = await siteOf(await api.get(created.id));
    expect(stored.location).toEqual(created.location);
  });

  test('SITE-EDT-01 [О] граничные координаты в PATCH принимаются', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.patch(created.id, { location: { lat: -90, lon: 180 } }));
    expect(site.location).toEqual({ lat: -90, lon: 180 });
  });

  test('SITE-EDT-01 [О] id, owner и created_at из тела PATCH игнорируются или отклоняются, но не применяются', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const response = await api.patch(created.id, { id: UNKNOWN_ID, created_at: '2000-01-01T00:00:00Z', name: created.name });
    expect(response.status()).toBeLessThan(500);
    const stored = await siteOf(await api.get(created.id));
    expect(stored.id).toBe(created.id);
    expect(stored.created_at).toBe(created.created_at);
  });

  test('SITE-EDT-01 [О] правка обновляет updated_at', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const newName = uniqueName('touch');
    tracker.trackName(newName);
    const before = (await (await api.get(created.id)).json()) as { updated_at: string };
    const after = (await (await api.patch(created.id, { name: newName })).json()) as { updated_at: string };
    expect(Date.parse(after.updated_at)).toBeGreaterThanOrEqual(Date.parse(before.updated_at));
  });

  test('SITE-EDT-10 [О] правка неактивной площадки: 200, статус остаётся «неактивна»', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    const newName = uniqueName('inactive-renamed');
    tracker.trackName(newName);
    const site = await siteOf(await api.patch(created.id, { name: newName }));
    expect(site.name).toBe(newName);
    expect(site.is_active).toBe(false);
  });

  test('SITE-EDT-10 [О] смена точки неактивной площадки без сделок разрешена', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    const site = await siteOf(await api.patch(created.id, { location: { lat: 56, lon: 53 } }));
    expect(site.location).toEqual({ lat: 56, lon: 53 });
    expect(site.is_active).toBe(false);
  });
});

interface InvalidPatch {
  id: string;
  title: string;
  message: string;
  body: Record<string, unknown>;
}
const INVALID_PATCH: InvalidPatch[] = [
  { id: 'SITE-EDT-04', title: 'пустое name', message: MSG.name, body: { name: '' } },
  { id: 'SITE-EDT-04', title: 'name из пробелов', message: MSG.name, body: { name: '   ' } },
  { id: 'SITE-EDT-04', title: 'пустой address_text', message: MSG.address, body: { address_text: '' } },
  { id: 'SITE-EDT-04', title: 'address_text из пробелов', message: MSG.address, body: { address_text: '   ' } },
  { id: 'SITE-EDT-07', title: 'lat = 91', message: MSG.pointInvalid, body: { location: { lat: 91, lon: 50 } } },
  { id: 'SITE-EDT-07', title: 'lat = -91', message: MSG.pointInvalid, body: { location: { lat: -91, lon: 50 } } },
  { id: 'SITE-EDT-07', title: 'lon = 181', message: MSG.pointInvalid, body: { location: { lat: 50, lon: 181 } } },
  { id: 'SITE-EDT-07', title: 'lon = -181', message: MSG.pointInvalid, body: { location: { lat: 50, lon: -181 } } },
  { id: 'SITE-EDT-07', title: 'в location нет lon', message: MSG.pointInvalid, body: { location: { lat: 50 } } },
  { id: 'SITE-EDT-07', title: 'пустой объект location', message: MSG.pointInvalid, body: { location: {} } },
];

test.describe('PATCH /sites/{id}: негативная валидация (§6.2)', () => {
  for (const { id, title, message, body } of INVALID_PATCH) {
    test(`${id} [К] ${title} → 400 «${message}», значения не меняются`, async ({ api, tracker }) => {
      const created = await createSiteViaApi(api, tracker);
      await expectStatus(await api.patch(created.id, body), 400, message);

      const stored = await siteOf(await api.get(created.id));
      expect([stored.name, stored.address_text, stored.location]).toEqual([created.name, created.address_text, created.location]);
    });
  }

  test('SITE-EDT-04 [О] при ошибке часть полей не применяется: валидный name рядом с невалидным адресом', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const newName = uniqueName('half');
    tracker.trackName(newName);
    await expectStatus(await api.patch(created.id, { name: newName, address_text: '' }), 400);
    expect((await siteOf(await api.get(created.id))).name).toBe(created.name);
  });

  test('API-EDT [О] битый JSON → 400', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const response = await api.request.patch(`/api/v1/sites/${created.id}`, { headers: { 'Content-Type': 'application/json' }, data: '{"name": ' });
    await expectStatus(response, 400);
  });
});

test.describe('PATCH /sites/{id}: владелец и статус менять нельзя (BR-03, BR-06)', () => {
  const FORBIDDEN: Array<{ title: string; body: Record<string, unknown>; message: string }> = [
    { title: 'owner_user_id', body: { owner_user_id: '00000000-0000-4000-8000-00000000beef' }, message: MSG.owner },
    { title: 'owner_org_id', body: { owner_org_id: '00000000-0000-4000-8000-00000000beef' }, message: MSG.owner },
    { title: 'is_active = false', body: { is_active: false }, message: MSG.status },
    { title: 'is_active = true', body: { is_active: true }, message: MSG.status },
  ];
  for (const { title, body, message } of FORBIDDEN) {
    test(`SITE-EDT-08 [К] ${title} в PATCH → 400 «${message}»`, async ({ api, tracker }) => {
      const created = await createSiteViaApi(api, tracker);
      await expectStatus(await api.patch(created.id, body), 400, message);
    });
  }

  test('SITE-EDT-08 [К] после попыток сменить владельца и статус они в БД прежние', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    for (const body of [{ owner_user_id: UNKNOWN_ID }, { owner_org_id: UNKNOWN_ID }, { is_active: false }]) {
      await api.patch(created.id, body);
    }
    const stored = await siteOf(await api.get(created.id));
    expect(stored.owner_user_id).toBe(created.owner_user_id);
    expect(stored.owner_org_id).toBeNull();
    expect(stored.is_active).toBe(true);
  });

  test('SITE-EDT-08 [К] owner в PATCH вместе с валидным name: ни name, ни owner не применяются', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const newName = uniqueName('with-owner');
    tracker.trackName(newName);
    await expectStatus(await api.patch(created.id, { name: newName, owner_user_id: UNKNOWN_ID }), 400, MSG.owner);
    expect((await siteOf(await api.get(created.id))).name).toBe(created.name);
  });
});

test.describe('PATCH /sites/{id}: доступ и контекст (§5.4 п.5, BR-17)', () => {
  test('SITE-EDT-13 [К] чужая площадка: 404, данные не меняются', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await (await apiAs('u0')).patch(created.id, { name: 'взлом' }), 404);
    expect((await siteOf(await api.get(created.id))).name).toBe(created.name);
  });

  test('SITE-EDT-13 [К] несуществующая площадка → 404', async ({ api }) => {
    await expectStatus(await api.patch(UNKNOWN_ID, { name: 'x' }), 404);
  });

  test('SITE-EDT-13 [О] не-UUID в id → 4xx без 500', async ({ api }) => {
    const response = await api.patch('not-a-uuid', { name: 'x' });
    expect([400, 404]).toContain(response.status());
  });

  test('SITE-CTX-02 [К] личная площадка в контексте организации → 404', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await api.patch(created.id, { name: 'x' }, ORG_A_ID), 404);
  });

  test('SITE-CTX-02 [К] площадка организации в личном контексте → 404, в контексте организации → 200', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });
    const newName = uniqueName('org-renamed');
    tracker.trackName(newName, ORG_A_ID);
    await expectStatus(await api.patch(org.id, { name: 'x' }), 404);
    const site = await siteOf(await api.patch(org.id, { name: newName }, ORG_A_ID));
    expect(site.name).toBe(newName);
    expect(site.owner_org_id).toBe(ORG_A_ID);
  });

  test('SITE-CTX-09 [К] PATCH с контекстом организации, где пользователь не участник → 403', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await api.patch(created.id, { name: 'x' }, UNKNOWN_ID), 403);
  });
});
