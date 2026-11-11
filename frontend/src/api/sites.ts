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

// origin/dev-back: SiteItemsCountsDto возвращает { items, counts }.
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
  if (!data || typeof data !== 'object' || !('items' in data)) {
    throw new Error('Некорректный ответ списка площадок');
  }
  return sitesForContext(data.items, context);
}

export function positionsCount(site: Site): number | '—' {
  return typeof site.positions_count === 'number'
    && Number.isInteger(site.positions_count) && site.positions_count >= 0
    ? site.positions_count : '—';
}

export interface CreateSiteInput { name: string; address_text: string; location: { lat: number; lon: number } }
export async function createSite(input: CreateSiteInput, context: SitesContext): Promise<Site> {
  const value = await apiFetch<unknown>('/sites', {
    method: 'POST',
    headers: context.organizationId ? { 'X-Organization-Id': context.organizationId } : {},
    body: JSON.stringify({ name: input.name.trim(), address_text: input.address_text.trim(),
      location: { lat: input.location.lat, lon: input.location.lon } }),
  });
  const [site] = sitesForContext([value], context);
  if (!site || !site.is_active) throw new Error('Некорректный ответ создания площадки');
  return site;
}

export interface SiteFieldErrors { name?: string; address?: string; point?: string }

// GlobalExceptionHandler: { error: 'VALIDATION_ERROR', fields: { ... } }.
export function siteFieldErrors(body: unknown): SiteFieldErrors {
  if (!body || typeof body !== 'object' || !('fields' in body)
    || !body.fields || typeof body.fields !== 'object') return {};
  const fields = body.fields as Record<string, unknown>;
  const errors: SiteFieldErrors = {};
  if (typeof fields.name === 'string') errors.name = fields.name;
  if (typeof fields.addressText === 'string') errors.address = fields.addressText;
  if (typeof fields.address_text === 'string') errors.address = fields.address_text;
  for (const key of ['location', 'location.lat', 'location.lon']) {
    if (typeof fields[key] === 'string') { errors.point = fields[key]; break; }
  }
  return errors;
}

export interface SiteLocation { lat: number; lon: number }
export interface SiteDto extends Site {
  location: SiteLocation; created_at: string; updated_at: string; has_active_deals?: boolean;
}
export interface SitePatch { name: string; address_text: string; location?: SiteLocation }
const contextHeaders = (organizationId: string | null): Record<string, string> => organizationId ? { 'X-Organization-Id': organizationId } : {};
export function getSite(id: string, organizationId: string | null, signal?: AbortSignal): Promise<SiteDto> {
  return apiFetch(`/sites/${encodeURIComponent(id)}`, { headers: contextHeaders(organizationId), signal });
}
export function updateSite(id: string, body: SitePatch, organizationId: string | null): Promise<SiteDto> {
  return apiFetch(`/sites/${encodeURIComponent(id)}`, { method: 'PATCH', headers: contextHeaders(organizationId), body: JSON.stringify(body) });
}
export function deactivateSite(id: string, organizationId: string | null): Promise<SiteDto> {
  return apiFetch(`/sites/${encodeURIComponent(id)}`, { method: 'DELETE', headers: contextHeaders(organizationId) });
}
export function activateSite(id: string, organizationId: string | null): Promise<SiteDto> {
  return apiFetch(`/sites/${encodeURIComponent(id)}/activate`, { method: 'POST', headers: contextHeaders(organizationId) });
}
