import { test, expect } from '../../../fixtures/api';
import { MSG, UUID_RE, expectSiteShape, expectStatus, idsOf, listOf, siteOf } from '../../../utils/apiAssert';
import { createSiteViaApi, type SiteDto } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

const ORG_A_ID = process.env.ORG_A_ID;
const POINT = { lat: 53.1959, lon: 50.1002 };

test.describe('POST /sites: успешное создание (J1, BR-01…BR-04)', () => {
  test('SITE-CRT-01 [К] 201, схема, is_active = true, владелец проставлен сервером из контекста', async ({ api, tracker }) => {
    const name = uniqueName();
    tracker.trackName(name);
    const response = await api.create({ name, address_text: 'ул. Тестовая, 1', location: POINT });
    const site = await siteOf(response, 201);
    tracker.trackId(site.id);

    expectSiteShape(site);
    expect(site.name).toBe(name);
    expect(site.address_text).toBe('ул. Тестовая, 1');
    expect(site.location).toEqual(POINT);
    expect(site.is_active).toBe(true);
    expect(site.owner_user_id).not.toBeNull();
    expect(site.owner_org_id).toBeNull();
    expect(site.positions_count).toBe(0);
    expect(site.has_active_deals).toBe(false);
  });

  test('SITE-CRT-01 [К] созданная площадка читается по id и есть в списке', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    expect((await siteOf(await api.get(created.id))).id).toBe(created.id);
    expect(idsOf(await listOf(await api.list({ q: created.name })))).toContain(created.id);
  });

  test('SITE-CRT-01 [О] id генерируется сервером (UUID), created_at ≈ текущее время', async ({ api, tracker }) => {
    const before = Date.now() - 60_000;
    const site = await createSiteViaApi(api, tracker);
    expect(site.id).toMatch(UUID_RE);
    const createdAt = Date.parse(site.created_at);
    expect(createdAt).toBeGreaterThan(before);
    expect(createdAt).toBeLessThan(Date.now() + 60_000);
  });

  test('SITE-CRT-01 [О] владелец один и тот же для площадок одного пользователя', async ({ api, tracker }) => {
    const first = await createSiteViaApi(api, tracker);
    const second = await createSiteViaApi(api, tracker);
    expect(second.owner_user_id).toBe(first.owner_user_id);
  });

  test('SITE-CRT-04 [О] повторное создание с теми же данными: 201 и новый id (дубликаты не запрещены)', async ({ api, tracker }) => {
    const name = uniqueName('dup');
    const first = await createSiteViaApi(api, tracker, { name });
    const second = await createSiteViaApi(api, tracker, { name });
    expect(second.id).not.toBe(first.id);
    expect(second.owner_user_id).toBe(first.owner_user_id);
  });

  test('SITE-CRT-09 [К] граничные координаты включительно: lat = ±90, lon = ±180 → 201', async ({ api, tracker }) => {
    for (const location of [{ lat: 90, lon: 180 }, { lat: -90, lon: -180 }, { lat: 0, lon: 0 }]) {
      const site = await createSiteViaApi(api, tracker, { location });
      expect(site.location, JSON.stringify(location)).toEqual(location);
    }
  });

  test('SITE-CRT-01 [О] точность координат сохраняется (7 знаков после запятой)', async ({ api, tracker }) => {
    const location = { lat: 53.1234567, lon: 50.7654321 };
    const created = await createSiteViaApi(api, tracker, { location });
    const site = await siteOf(await api.get(created.id));
    expect(site.location.lat).toBeCloseTo(location.lat, 6);
    expect(site.location.lon).toBeCloseTo(location.lon, 6);
  });

  test('SITE-CRT-01 [О] юникод, эмодзи и спецсимволы в названии и адресе сохраняются как есть', async ({ api, tracker }) => {
    const name = uniqueName('Ёё «кавычки» & <b>теги</b> 😀');
    tracker.trackName(name);
    const response = await api.create({ name, address_text: 'ул. Ёлочная, д. 1/2 «А» <script>', location: POINT });
    const site = await siteOf(response, 201);
    tracker.trackId(site.id);
    const stored = await siteOf(await api.get(site.id));
    expect(stored.name).toBe(name);
    expect(stored.address_text).toBe('ул. Ёлочная, д. 1/2 «А» <script>');
  });

  test('SITE-CRT-01 [О] длинное название (500 символов) не приводит к 500', async ({ api, tracker }) => {
    const name = uniqueName('L') + 'я'.repeat(500);
    tracker.trackName(name);
    const response = await api.create({ name, address_text: 'ул. Тестовая, 1', location: POINT });
    expect(response.status()).toBeLessThan(500);
    if (response.status() === 201) tracker.trackId(((await response.json()) as SiteDto).id);
  });

  test('SITE-CRT-01 [О] очень длинное название (5000 символов): 4xx или 201, но не 500', async ({ api, tracker }) => {
    const name = uniqueName('XL') + 'я'.repeat(5000);
    tracker.trackName(name);
    const response = await api.create({ name, address_text: 'ул. Тестовая, 1', location: POINT });
    expect(response.status()).toBeLessThan(500);
    if (response.status() === 201) tracker.trackId(((await response.json()) as SiteDto).id);
  });

  test('SITE-CRT-01 [О] название с пробелами по краям: площадка создаётся', async ({ api, tracker }) => {
    const name = uniqueName('trim');
    tracker.trackName(name);
    const response = await api.create({ name: `  ${name}  `, address_text: 'ул. Тестовая, 1', location: POINT });
    const site = await siteOf(response, 201);
    tracker.trackId(site.id);
    expect(site.name.trim()).toBe(name);
  });
});

/** Валидация тела (§6.2): ошибка 400 с текстом, запись не создаётся. */
interface InvalidCase {
  id: string;
  title: string;
  message: string;
  /** Маркер в адресе нужен, чтобы после запроса убедиться, что записи нет. */
  body: (marker: string) => unknown;
}
const location = POINT;
const INVALID: InvalidCase[] = [
  { id: 'SITE-CRT-06', title: 'нет поля name', message: MSG.name, body: (m) => ({ address_text: m, location }) },
  { id: 'SITE-CRT-06', title: 'пустое name', message: MSG.name, body: (m) => ({ name: '', address_text: m, location }) },
  { id: 'SITE-CRT-06', title: 'name из пробелов', message: MSG.name, body: (m) => ({ name: '   ', address_text: m, location }) },
  { id: 'SITE-CRT-06', title: 'name = null', message: MSG.name, body: (m) => ({ name: null, address_text: m, location }) },
  { id: 'SITE-CRT-07', title: 'нет поля address_text', message: MSG.address, body: (m) => ({ name: m, location }) },
  { id: 'SITE-CRT-07', title: 'пустой address_text', message: MSG.address, body: (m) => ({ name: m, address_text: '', location }) },
  { id: 'SITE-CRT-07', title: 'address_text из пробелов', message: MSG.address, body: (m) => ({ name: m, address_text: '   ', location }) },
  { id: 'SITE-CRT-07', title: 'address_text = null', message: MSG.address, body: (m) => ({ name: m, address_text: null, location }) },
  { id: 'SITE-CRT-08', title: 'нет поля location', message: MSG.pointRequired, body: (m) => ({ name: m, address_text: m }) },
  { id: 'SITE-CRT-08', title: 'location = null', message: MSG.pointRequired, body: (m) => ({ name: m, address_text: m, location: null }) },
  { id: 'SITE-CRT-09', title: 'lat = 91', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lat: 91, lon: 50 } }) },
  { id: 'SITE-CRT-09', title: 'lat = -91', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lat: -91, lon: 50 } }) },
  { id: 'SITE-CRT-09', title: 'lon = 181', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lat: 53, lon: 181 } }) },
  { id: 'SITE-CRT-09', title: 'lon = -181', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lat: 53, lon: -181 } }) },
  { id: 'SITE-CRT-09', title: 'lat = 90.0001 (чуть за границей)', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lat: 90.0001, lon: 50 } }) },
  { id: 'SITE-CRT-09', title: 'lon = 180.0001 (чуть за границей)', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lat: 53, lon: 180.0001 } }) },
  { id: 'SITE-CRT-09', title: 'в location нет lon', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lat: 53 } }) },
  { id: 'SITE-CRT-09', title: 'в location нет lat', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: { lon: 50 } }) },
  { id: 'SITE-CRT-09', title: 'пустой объект location', message: MSG.pointInvalid, body: (m) => ({ name: m, address_text: m, location: {} }) },
];

test.describe('POST /sites: негативная валидация (§6.2)', () => {
  for (const { id, title, message, body } of INVALID) {
    test(`${id} [К] ${title} → 400 «${message}», записи нет`, async ({ api }) => {
      const marker = uniqueName('invalid');
      await expectStatus(await api.createRaw(body(marker)), 400, message);
      expect((await listOf(await api.list({ q: marker }))).items, 'площадка не должна появиться').toHaveLength(0);
    });
  }

  test('SITE-CRT-09 [К] координаты строкой вместо числа → 400', async ({ api }) => {
    await expectStatus(await api.createRaw({ name: uniqueName(), address_text: 'a', location: { lat: 'abc', lon: 'def' } }), 400);
  });

  test('SITE-CRT-06 [О] пустое тело {} → 400', async ({ api }) => {
    await expectStatus(await api.createRaw({}), 400);
  });

  test('SITE-CRT-06 [О] несколько ошибок сразу: возвращаются поля name и address', async ({ api }) => {
    const body = await expectStatus(await api.createRaw({ name: '', address_text: '', location }), 400);
    expect(body).toContain(MSG.name);
    expect(body).toContain(MSG.address);
  });

  test('API-CRT [О] битый JSON → 400, не 500', async ({ api }) => {
    const response = await api.request.post('/api/v1/sites', { headers: { 'Content-Type': 'application/json' }, data: '{"name": "x", ' });
    await expectStatus(response, 400);
  });

  test('API-CRT [О] тело-массив вместо объекта → 400', async ({ api }) => {
    await expectStatus(await api.createRaw([]), 400);
  });

  test('API-CRT [О] POST без тела → 400', async ({ api }) => {
    const response = await api.request.post('/api/v1/sites', { headers: { 'Content-Type': 'application/json' } });
    await expectStatus(response, 400);
  });

  test('API-CRT [О] Content-Type text/plain → 4xx, не 500', async ({ api }) => {
    const response = await api.request.post('/api/v1/sites', { headers: { 'Content-Type': 'text/plain' }, data: 'name=x' });
    expect(response.status()).toBeGreaterThanOrEqual(400);
    expect(response.status()).toBeLessThan(500);
  });

  test('API-CRT [О] PUT на /sites не создаёт площадки: 404 или 405', async ({ api }) => {
    const response = await api.request.put('/api/v1/sites', { data: { name: 'x', address_text: 'y', location } });
    expect([404, 405]).toContain(response.status());
  });
});

test.describe('POST /sites: контекст организации (BR-03, BR-17, §5.2–5.3)', () => {
  test('SITE-CRT-04 [К] создание в контексте организации: владелец организация, owner_user_id пуст', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID: организация, где U1 участник');
    const site = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });
    expectSiteShape(site);
    expect(site.owner_org_id).toBe(ORG_A_ID);
    expect(site.owner_user_id).toBeNull();
    expect(site.is_active).toBe(true);
  });

  test('SITE-CRT-04 [К] площадка организации отсутствует в личном контексте', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const site = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });
    expect(idsOf(await listOf(await api.list({ q: site.name })))).not.toContain(site.id);
    await expectStatus(await api.get(site.id), 404);
  });

  test('SITE-CTX-09 [К] POST в организацию, где пользователь не участник (несуществующая) → 403, площадка не создаётся', async ({ api, tracker }) => {
    const marker = uniqueName('stranger');
    tracker.trackName(marker);
    const stranger = '00000000-0000-4000-8000-00000000dead';
    await expectStatus(await api.create({ name: marker, address_text: marker, location: POINT }, stranger), 403, MSG.noAccess);
    expect((await listOf(await api.list({ q: marker }))).items).toHaveLength(0);
  });

  test('SITE-CTX-09 [К] POST в организацию, где U1 не участник (ORG_X_ID) → 403', async ({ api }) => {
    const orgX = process.env.ORG_X_ID;
    test.skip(!orgX, 'Не задан ORG_X_ID: организация, где U1 не состоит');
    await expectStatus(await api.create({ name: uniqueName('x'), address_text: 'a', location: POINT }, orgX), 403);
  });

  test('SITE-CTX-09 [О] некорректный UUID в X-Organization-Id → 400', async ({ api }) => {
    await expectStatus(await api.create({ name: uniqueName('bad-org'), address_text: 'a', location: POINT }, 'not-a-uuid'), 400);
  });

  test('SITE-CTX-09 [О] пустой X-Organization-Id трактуется как личный контекст', async ({ api, tracker }) => {
    const marker = uniqueName('blank-org');
    tracker.trackName(marker);
    const response = await api.request.post('/api/v1/sites', {
      headers: { 'X-Organization-Id': '' },
      data: { name: marker, address_text: marker, location: POINT },
    });
    const site = await siteOf(response, 201);
    tracker.trackId(site.id);
    expect(site.owner_org_id).toBeNull();
  });

  test('SITE-CTX-08 [К] заблокированная организация: создание → 403', async ({ api }) => {
    const blockedOrg = process.env.ORG_BLOCKED_ID;
    test.skip(!blockedOrg, 'Не задан ORG_BLOCKED_ID: заблокированная организация, где U1 участник');
    await expectStatus(await api.create({ name: uniqueName('blocked'), address_text: 'a', location: POINT }, blockedOrg), 403);
  });
});
