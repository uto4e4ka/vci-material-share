import { apiFetch } from './client.ts';

export interface Site {
  id: string;
  name: string;
  address_text: string;
  is_active: boolean;
  owner_user_id: string | null;
  owner_org_id: string | null;
  positions_count?: number;
}

export interface SitesContext {
  userId: string;
  organizationId: string | null;
}

// Задача tpivt2_26-41 явно задаёт массив (OpenAPI, страница 953).
// Обёртку {items, counts} из предложения O-4 не подставляем молча.
export function sitesForContext(value: unknown, context: SitesContext): Site[] {
  if (!Array.isArray(value)) throw new Error('Некорректный ответ списка площадок');
  const ids = new Set<string>();
  return value.filter((item): item is Site => {
    if (!item || typeof item !== 'object'
      || typeof item.id !== 'string' || !item.id
      || typeof item.name !== 'string' || typeof item.address_text !== 'string'
      || typeof item.is_active !== 'boolean'
      || (item.owner_user_id !== null && typeof item.owner_user_id !== 'string')
      || (item.owner_org_id !== null && typeof item.owner_org_id !== 'string')) {
      throw new Error('Некорректный ответ списка площадок');
    }
    const own = context.organizationId
      ? item.owner_org_id === context.organizationId && item.owner_user_id === null
      : item.owner_user_id === context.userId && item.owner_org_id === null;
    if (!own || ids.has(item.id)) return false;
    ids.add(item.id);
    return true;
  });
}

export async function getSites(context: SitesContext, signal: AbortSignal): Promise<Site[]> {
  const data = await apiFetch<unknown>('/sites', {
    signal,
    headers: context.organizationId ? { 'X-Organization-Id': context.organizationId } : {},
  });
  return sitesForContext(data, context);
}

export function positionsCount(site: Site): number | '—' {
  return typeof site.positions_count === 'number'
    && Number.isInteger(site.positions_count) && site.positions_count >= 0
    ? site.positions_count : '—';
}
