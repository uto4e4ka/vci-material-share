import { expect, type APIResponse } from '@playwright/test';
import type { SiteDto, SitesList } from './sitesApi';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const UNKNOWN_ID = '00000000-0000-4000-8000-00000000dead';

export const MSG = {
  name: 'Введите название',
  address: 'Введите адрес',
  pointRequired: 'Укажите точку на карте',
  pointInvalid: 'Укажите корректную точку на карте',
  owner: 'Владельца площадки изменить нельзя',
  status: 'Статус меняется отдельным действием',
  locationLocked: 'Точку нельзя изменить: по позициям площадки есть активные сделки',
  deactivateLocked: 'Нельзя деактивировать: по позициям площадки есть активные сделки',
  noAccess: 'Нет доступа',
} as const;

export async function expectStatus(response: APIResponse, status: number, text?: string): Promise<string> {
  const body = await response.text().catch(() => '');
  expect(response.status(), `${new URL(response.url()).pathname} → ${body.slice(0, 300)}`).toBe(status);
  if (text) expect(body).toContain(text);
  return body;
}

export async function siteOf(response: APIResponse, status = 200): Promise<SiteDto> {
  await expectStatus(response, status);
  return (await response.json()) as SiteDto;
}

export async function listOf(response: APIResponse): Promise<SitesList> {
  await expectStatus(response, 200);
  return (await response.json()) as SitesList;
}

export const idsOf = (list: SitesList): string[] => list.items.map((site) => site.id);

export function expectSiteShape(site: SiteDto): void {
  expect(site.id).toMatch(UUID_RE);
  expect(typeof site.name).toBe('string');
  expect(typeof site.address_text).toBe('string');
  expect(typeof site.location.lat).toBe('number');
  expect(typeof site.location.lon).toBe('number');
  expect(typeof site.is_active).toBe('boolean');
  expect(Number.isNaN(Date.parse(site.created_at))).toBe(false);
  expect(typeof site.positions_count).toBe('number');
  expect(typeof site.has_active_deals).toBe('boolean');
  expect(Boolean(site.owner_user_id) !== Boolean(site.owner_org_id), 'ровно один владелец: пользователь или организация').toBe(true);
}
