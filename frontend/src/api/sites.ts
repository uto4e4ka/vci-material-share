import { apiFetch } from './client';

export interface SiteLocation {
  lat: number;
  lon: number;
}

export interface SiteDto {
  id: string;
  owner_user_id: string | null;
  owner_org_id: string | null;
  name: string;
  address_text: string;
  location: SiteLocation;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  positions_count?: number;
  has_active_deals?: boolean;
}

// В теле только эти поля. is_active и owner_* не передаются.
export interface SitePatch {
  name: string;
  address_text: string;
  location?: SiteLocation;
}

export function getSite(id: string, signal?: AbortSignal): Promise<SiteDto> {
  return apiFetch<SiteDto>(`/sites/${encodeURIComponent(id)}`, { signal });
}

export function updateSite(id: string, body: SitePatch, signal?: AbortSignal): Promise<SiteDto> {
  return apiFetch<SiteDto>(`/sites/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
    signal,
  });
}

export function deactivateSite(id: string, signal?: AbortSignal): Promise<SiteDto> {
  return apiFetch<SiteDto>(`/sites/${encodeURIComponent(id)}`, { method: 'DELETE', signal });
}

export function activateSite(id: string, signal?: AbortSignal): Promise<SiteDto> {
  return apiFetch<SiteDto>(`/sites/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
    signal,
  });
}
