import { test, expect } from '../../../fixtures/api';
import { MSG, expectStatus, siteOf } from '../../../utils/apiAssert';

const ACTIVE_DEAL_SITES = [
  { env: 'SITE_PROPOSED_ID', status: 'proposed' },
  { env: 'SITE_REQUESTED_ID', status: 'requested' },
  { env: 'SITE_CONFIRMED_ID', status: 'confirmed' },
] as const;

const skipReason = (env: string, status: string) => `Не автоматизировано: нет фикстуры ${env} (сделка ${status}). Ручной регресс`;

for (const { env, status } of ACTIVE_DEAL_SITES) {
  test.describe(`Площадка со сделкой ${status}`, () => {
    test(`SITE-DEA-06 [К] деактивация → 409 «${MSG.deactivateLocked}», площадка остаётся активной`, async ({ api }) => {
      const id = process.env[env];
      test.skip(!id, skipReason(env, status));
      await expectStatus(await api.deactivate(id!), 409, MSG.deactivateLocked);
      expect((await siteOf(await api.get(id!))).is_active).toBe(true);
    });

    test(`SITE-EDT-06 [К] смена точки → 409 «${MSG.locationLocked}», координаты прежние`, async ({ api }) => {
      const id = process.env[env];
      test.skip(!id, skipReason(env, status));
      const before = await siteOf(await api.get(id!));
      const moved = { lat: before.location.lat + 0.01, lon: before.location.lon + 0.01 };
      await expectStatus(await api.patch(id!, { location: moved }), 409, MSG.locationLocked);
      expect((await siteOf(await api.get(id!))).location).toEqual(before.location);
    });

    test('SITE-EDT-05 [К] название и адрес правятся при активных сделках (блокируется только точка)', async ({ api }) => {
      const id = process.env[env];
      test.skip(!id, skipReason(env, status));
      const before = await siteOf(await api.get(id!));
      const site = await siteOf(await api.patch(id!, { name: before.name, address_text: before.address_text }));
      expect(site.name).toBe(before.name);
    });

    test('SITE-EDT-06 [О] PATCH с теми же координатами при активных сделках не считается сменой точки: 200', async ({ api }) => {
      const id = process.env[env];
      test.skip(!id, skipReason(env, status));
      const before = await siteOf(await api.get(id!));
      const site = await siteOf(await api.patch(id!, { location: before.location }));
      expect(site.location).toEqual(before.location);
    });

    test('SITE-LST-01 [О] has_active_deals = true в карточке и списке', async ({ api }) => {
      const id = process.env[env];
      test.skip(!id, skipReason(env, status));
      expect((await siteOf(await api.get(id!))).has_active_deals).toBe(true);
    });

    test('SITE-DEA-14 [О] активация уже активной площадки со сделкой: 200', async ({ api }) => {
      const id = process.env[env];
      test.skip(!id, skipReason(env, status));
      expect((await siteOf(await api.activate(id!))).is_active).toBe(true);
    });
  });
}

test.describe('Площадка только с завершёнными сделками', () => {
  test.describe.configure({ mode: 'serial' });
  const id = process.env.SITE_DONE_ID;
  const reason = 'Не автоматизировано: нет фикстуры SITE_DONE_ID (сделки completed, cancelled, rejected). Ручной регресс';

  test('SITE-EDT-07 [К] смена точки разрешена: 200', async ({ api }) => {
    test.skip(!id, reason);
    const before = await siteOf(await api.get(id!));
    const moved = { lat: before.location.lat + 0.001, lon: before.location.lon + 0.001 };
    try {
      expect((await siteOf(await api.patch(id!, { location: moved }))).location).toEqual(moved);
    } finally {
      await api.patch(id!, { location: before.location });
    }
  });

  test('SITE-DEA-07 [К] деактивация разрешена, затем активация возвращает как было', async ({ api }) => {
    test.skip(!id, reason);
    try {
      expect((await siteOf(await api.deactivate(id!))).is_active).toBe(false);
    } finally {
      expect((await siteOf(await api.activate(id!))).is_active).toBe(true);
    }
  });

  test('SITE-LST-01 [О] has_active_deals = false', async ({ api }) => {
    test.skip(!id, reason);
    expect((await siteOf(await api.get(id!))).has_active_deals).toBe(false);
  });
});
