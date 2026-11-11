// Вымышленные данные в форме GET /sites. Живой API подключается в tpivt2_26-41.
export interface Site {
  id: string;
  name: string;
  address_text: string;
  location: { lat: number; lon: number };
  is_active: boolean;
  owner_user_id: string | null;
  owner_org_id: string | null;
  created_at: string;
  positions_count?: number;
}

export interface SitesContext { userId: string; organizationId: string | null }

export const MOCK_ORGANIZATIONS = [
  { id: '00000000-0000-4000-8000-000000000101', name: 'Учебная организация' },
  { id: '00000000-0000-4000-8000-000000000102', name: 'Новая организация' },
];

export function mockSites(context: SitesContext): Site[] {
  if (context.organizationId === MOCK_ORGANIZATIONS[1].id) return [];
  if (context.organizationId && context.organizationId !== MOCK_ORGANIZATIONS[0].id) return [];
  const owner = context.organizationId
    ? { owner_user_id: null, owner_org_id: context.organizationId }
    : { owner_user_id: context.userId, owner_org_id: null };
  return [
    {
      id: '00000000-0000-4000-8000-000000000001',
      name: context.organizationId ? 'Учебный склад организации' : 'Учебный склад',
      address_text: 'Вымышленный город, Учебная улица, 1',
      location: { lat: 0, lon: 0 }, is_active: true, positions_count: 3,
      ...owner, created_at: '2026-10-01T00:00:00Z',
    },
    {
      id: '00000000-0000-4000-8000-000000000002', name: 'Учебный гараж',
      address_text: 'Вымышленный город, Примерная улица, 2',
      location: { lat: 0, lon: 0 }, is_active: false,
      ...owner, created_at: '2026-10-02T00:00:00Z',
    },
  ];
}

export function loadMockSites(context: SitesContext, signal: AbortSignal): Promise<Site[]> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(mockSites(context));
    }, 350);
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function positionsCount(site: Site): number | '—' {
  return typeof site.positions_count === 'number'
    && Number.isInteger(site.positions_count) && site.positions_count >= 0
    ? site.positions_count : '—';
}
