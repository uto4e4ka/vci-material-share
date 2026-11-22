import { test, expect } from '../../../fixtures/api';
import { hasCredentials } from '../../../fixtures/sites-users';
import { expectSiteShape, expectStatus, idsOf, listOf } from '../../../utils/apiAssert';
import { createSiteViaApi, type SiteDto } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

const ORG_A_ID = process.env.ORG_A_ID;

test.describe('GET /sites: форма, фильтры, поиск, сортировка (§4.1, §7.1)', () => {
  
  test('SITE-LST-01 [К] личный контекст: ответ {items, counts}, схема каждой площадки, владелец личный', async ({ api, tracker }) => {
    const active = await createSiteViaApi(api, tracker, { name: uniqueName('active') });
    const inactive = await createSiteViaApi(api, tracker, { name: uniqueName('inactive'), active: false });

    const list = await listOf(await api.list());
    expect(Array.isArray(list.items)).toBe(true);
    expect(list.counts).toEqual({ all: expect.any(Number), active: expect.any(Number), inactive: expect.any(Number) });

    expect(idsOf(list)).toEqual(expect.arrayContaining([active.id, inactive.id]));
    for (const site of list.items) {
      expectSiteShape(site);
      expect(site.owner_user_id, 'личный контекст: площадки пользователя').not.toBeNull();
      expect(site.owner_org_id, 'личный контекст: площадок организации быть не должно').toBeNull();
    }
  });

  test('SITE-LST-01 [К] у созданной площадки нет позиций и сделок: positions_count = 0, has_active_deals = false', async ({ api, tracker }) => {
    const site = await createSiteViaApi(api, tracker);
    const found = (await listOf(await api.list({ q: site.name }))).items.find((item) => item.id === site.id)!;
    expect(found.positions_count).toBe(0);
    expect(found.has_active_deals).toBe(false);
  });

  test('SITE-LST-02 [К] status=ACTIVE: только активные', async ({ api, tracker }) => {
    const active = await createSiteViaApi(api, tracker, { name: uniqueName('active') });
    const inactive = await createSiteViaApi(api, tracker, { name: uniqueName('inactive'), active: false });

    const list = await listOf(await api.list({ status: 'ACTIVE' }));
    expect(idsOf(list)).toContain(active.id);
    expect(idsOf(list)).not.toContain(inactive.id);
    expect(list.items.every((site: SiteDto) => site.is_active)).toBe(true);
  });

  test('SITE-LST-02 [К] status=INACTIVE: только неактивные', async ({ api, tracker }) => {
    const active = await createSiteViaApi(api, tracker, { name: uniqueName('active') });
    const inactive = await createSiteViaApi(api, tracker, { name: uniqueName('inactive'), active: false });

    const list = await listOf(await api.list({ status: 'INACTIVE' }));
    expect(idsOf(list)).toContain(inactive.id);
    expect(idsOf(list)).not.toContain(active.id);
    expect(list.items.every((site: SiteDto) => !site.is_active)).toBe(true);
  });

  test('SITE-LST-02 [К] status=ALL и без параметра: активные и неактивные вместе', async ({ api, tracker }) => {
    const active = await createSiteViaApi(api, tracker, { name: uniqueName('active') });
    const inactive = await createSiteViaApi(api, tracker, { name: uniqueName('inactive'), active: false });

    for (const params of [{ status: 'ALL' }, {}]) {
      const ids = idsOf(await listOf(await api.list(params)));
      expect(ids, JSON.stringify(params)).toEqual(expect.arrayContaining([active.id, inactive.id]));
    }
  });
  
  test('SITE-LST-02 [О] недопустимое значение status → 400', async ({ api }) => {
    await expectStatus(await api.list({ status: 'NOT_A_STATUS' }), 400);
  });

  test('SITE-LST-02 [О] недопустимое значение sort → 400', async ({ api }) => {
    await expectStatus(await api.list({ sort: 'NOT_A_SORT' }), 400);
  });

  test('SITE-LST-02 [О] status в нижнем регистре не принимается → 400 (допустимы ALL / ACTIVE / INACTIVE)', async ({ api }) => {
    await expectStatus(await api.list({ status: 'active' }), 400);
  });

  test('SITE-LST-02 [О] поиск q по названию без учёта регистра', async ({ api, tracker }) => {
    const site = await createSiteViaApi(api, tracker, { name: uniqueName('Search') });
    for (const q of [site.name, site.name.toUpperCase(), site.name.toLowerCase()]) {
      expect(idsOf(await listOf(await api.list({ q }))), q).toContain(site.id);
    }
  });

  test('SITE-LST-02 [О] поиск q по адресу', async ({ api, tracker }) => {
    const address = uniqueName('addr');
    tracker.trackName(address);
    const response = await api.create({ name: uniqueName('by-address'), address_text: address, location: { lat: 53.1, lon: 50.1 } });
    const site = (await response.json()) as SiteDto;
    tracker.trackId(site.id);
    expect(idsOf(await listOf(await api.list({ q: address })))).toContain(site.id);
  });

  test('SITE-LST-02 [О] поиск по части названия находит площадку, посторонняя строка не находит ничего', async ({ api, tracker }) => {
    const site = await createSiteViaApi(api, tracker, { name: uniqueName('part') });
    expect(idsOf(await listOf(await api.list({ q: site.name.slice(8, 20) })))).toContain(site.id);
    expect((await listOf(await api.list({ q: 'нет-такой-площадки-zzz-9f3' }))).items).toHaveLength(0);
  });

  test('SITE-LST-02 [О] пустой q не фильтрует список', async ({ api, tracker }) => {
    const site = await createSiteViaApi(api, tracker);
    expect(idsOf(await listOf(await api.list({ q: '' })))).toContain(site.id);
  });

  test('SITE-LST-02 [О] q совмещается со status: неактивная площадка не попадает в ACTIVE', async ({ api, tracker }) => {
    const site = await createSiteViaApi(api, tracker, { active: false });
    expect(idsOf(await listOf(await api.list({ q: site.name, status: 'ACTIVE' })))).not.toContain(site.id);
    expect(idsOf(await listOf(await api.list({ q: site.name, status: 'INACTIVE' })))).toContain(site.id);
  });

  test('SITE-LST-02 [О] спецсимволы в q не ломают запрос (%, _, кавычки)', async ({ api }) => {
    for (const q of ['%', '_', "'", '"; DROP TABLE sites; --', '\\']) {
      const response = await api.list({ q });
      expect(response.status(), `q=${q}`).toBeLessThan(500);
    }
  });

  test('SITE-LST-11 [О] sort=NAME_ASC: по названию по возрастанию', async ({ api, tracker }) => {
    const c = await createSiteViaApi(api, tracker, { name: uniqueName('sort-c') });
    const a = await createSiteViaApi(api, tracker, { name: uniqueName('sort-a') });
    const b = await createSiteViaApi(api, tracker, { name: uniqueName('sort-b') });

    const order = idsOf(await listOf(await api.list({ sort: 'NAME_ASC' }))).filter((id) => [a.id, b.id, c.id].includes(id));
    expect(order).toEqual([a.id, b.id, c.id]);
  });

  test('SITE-LST-11 [О] sort=CREATED_DESC: новые первыми', async ({ api, tracker }) => {
    const first = await createSiteViaApi(api, tracker, { name: uniqueName('created-1') });
    const second = await createSiteViaApi(api, tracker, { name: uniqueName('created-2') });
    const third = await createSiteViaApi(api, tracker, { name: uniqueName('created-3') });

    const order = idsOf(await listOf(await api.list({ sort: 'CREATED_DESC' }))).filter((id) => [first.id, second.id, third.id].includes(id));
    expect(order).toEqual([third.id, second.id, first.id]);
  });

  test('SITE-LST-11 [О] sort по умолчанию (ACTIVE_FIRST): активные раньше неактивных', async ({ api, tracker }) => {
    const inactive = await createSiteViaApi(api, tracker, { name: uniqueName('first-inactive'), active: false });
    const active = await createSiteViaApi(api, tracker, { name: uniqueName('then-active') });

    for (const params of [{}, { sort: 'ACTIVE_FIRST' }]) {
      const ids = idsOf(await listOf(await api.list(params)));
      expect(ids.indexOf(active.id), JSON.stringify(params)).toBeLessThan(ids.indexOf(inactive.id));
    }
  });

  test('SITE-LST-03 [О] у пользователя без площадок: 200 и пустой список', async ({ apiAs }) => {
    const u0 = await apiAs('u0');
    const list = await listOf(await u0.list());
    test.skip(list.items.length > 0, 'Предусловие не выполнено: у U0 на стенде есть площадки');
    expect(list.items).toEqual([]);
    expect(list.counts).toEqual({ all: 0, active: 0, inactive: 0 });
  });

  test('SITE-CRD-03 [К] чужие площадки не попадают в список: U0 не видит площадки U1', async ({ api, apiAs, tracker }) => {
    const site = await createSiteViaApi(api, tracker);
    const u0 = await apiAs('u0');
    expect(idsOf(await listOf(await u0.list()))).not.toContain(site.id);
    expect(idsOf(await listOf(await u0.list({ q: site.name })))).not.toContain(site.id);
  });

  test('SITE-LST-01 [О] список не содержит дубликатов площадок', async ({ api, tracker }) => {
    await createSiteViaApi(api, tracker);
    const ids = idsOf(await listOf(await api.list()));
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('SITE-LST-01 [О] список содержит только площадки своего контекста (нет орг-площадок в личном)', async ({ api }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const list = await listOf(await api.list());
    expect(list.items.every((site: SiteDto) => site.owner_org_id === null)).toBe(true);
  });

  test('SITE-ROLE-06 [К] админ запрашивает список: 403 «Нет доступа»', async ({ apiAs }) => {
    test.skip(!hasCredentials('adm'), 'Нет учётки ADM в секретах');
    await expectStatus(await (await apiAs('adm')).list(), 403, 'Нет доступа');
  });
});
