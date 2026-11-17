import type { APIRequestContext, APIResponse } from '@playwright/test';
import { AUTO_PREFIX, uniqueName } from './env';

export interface SiteDto {
  id: string;
  name: string;
  address_text: string;
  location: { lat: number; lon: number };
  is_active: boolean;
  owner_user_id: string | null;
  owner_org_id: string | null;
  created_at: string;
  positions_count: number;
  has_active_deals: boolean;
}

export interface SitesList {
  items: SiteDto[];
  counts: { all: number; active: number; inactive: number };
}

export interface CreateSiteInput {
  name: string;
  address_text: string;
  location: { lat: number; lon: number };
}

export class SitesApi {
  constructor(readonly request: APIRequestContext) {}

  private headers(orgId?: string | null): Record<string, string> {
    return orgId ? { 'X-Organization-Id': orgId } : {};
  }

  create(input: CreateSiteInput, orgId?: string | null): Promise<APIResponse> {
    return this.request.post('/api/v1/sites', { data: input, headers: this.headers(orgId) });
  }

  createRaw(data: unknown, orgId?: string | null): Promise<APIResponse> {
    return this.request.post('/api/v1/sites', { data: data as never, headers: this.headers(orgId) });
  }

  list(params: { status?: string; q?: string; sort?: string } = {}, orgId?: string | null): Promise<APIResponse> {
    const query = new URLSearchParams(params as Record<string, string>).toString();
    return this.request.get(`/api/v1/sites${query ? `?${query}` : ''}`, { headers: this.headers(orgId) });
  }

  get(id: string, orgId?: string | null): Promise<APIResponse> {
    return this.request.get(`/api/v1/sites/${id}`, { headers: this.headers(orgId) });
  }

  patch(id: string, body: Record<string, unknown>, orgId?: string | null): Promise<APIResponse> {
    return this.request.patch(`/api/v1/sites/${id}`, { data: body, headers: this.headers(orgId) });
  }

  deactivate(id: string, orgId?: string | null): Promise<APIResponse> {
    return this.request.delete(`/api/v1/sites/${id}`, { headers: this.headers(orgId) });
  }

  activate(id: string, orgId?: string | null): Promise<APIResponse> {
    return this.request.post(`/api/v1/sites/${id}/activate`, { headers: this.headers(orgId) });
  }
}

interface Tracked {
  id?: string;
  name?: string;
  orgId?: string | null;
}

export class SiteTracker {
  private readonly items: Tracked[] = [];

  trackId(id: string, orgId?: string | null): void {
    this.items.push({ id, orgId });
  }

  trackName(name: string, orgId?: string | null): void {
    this.items.push({ name, orgId });
  }

  async cleanup(api: SitesApi): Promise<void> {
    for (const item of this.items) {
      try {
        const sites = item.id ? await this.byId(api, item) : await this.byName(api, item);
        for (const site of sites) {
          if (!site.name.startsWith(AUTO_PREFIX)) continue; // чужое и не наше не трогаем
          if (site.is_active) await api.deactivate(site.id, item.orgId);
        }
      } catch (error) {
        console.warn(`[cleanup] не удалось деактивировать тестовую площадку: ${(error as Error).message}`);
      }
    }
  }

  private async byId(api: SitesApi, item: Tracked): Promise<SiteDto[]> {
    const response = await api.get(item.id!, item.orgId);
    return response.ok() ? [(await response.json()) as SiteDto] : [];
  }

  private async byName(api: SitesApi, item: Tracked): Promise<SiteDto[]> {
    const response = await api.list({ q: item.name! }, item.orgId);
    if (!response.ok()) return [];
    const list = (await response.json()) as SitesList;
    return list.items.filter((site) => site.name === item.name);
  }
}

export interface CreateViaApiOptions {
  name?: string;
  active?: boolean;
  orgId?: string | null;
  location?: { lat: number; lon: number };
}

export async function createSiteViaApi(
  api: SitesApi,
  tracker: SiteTracker,
  options: CreateViaApiOptions = {},
): Promise<SiteDto> {
  const name = options.name ?? uniqueName();
  tracker.trackName(name, options.orgId);
  const response = await api.create(
    { name, address_text: 'ул. Автотестовая, 1', location: options.location ?? { lat: 53.1959, lon: 50.1002 } },
    options.orgId,
  );
  if (response.status() !== 201) {
    throw new Error(`Подготовка данных: POST /sites вернул ${response.status()}, ожидался 201`);
  }
  const site = (await response.json()) as SiteDto;
  tracker.trackId(site.id, options.orgId);

  if (options.active === false) {
    const deactivated = await api.deactivate(site.id, options.orgId);
    if (!deactivated.ok()) throw new Error(`Подготовка данных: деактивация вернула ${deactivated.status()}`);
    site.is_active = false;
  }
  return site;
}
