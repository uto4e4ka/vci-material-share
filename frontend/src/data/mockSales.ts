// Фикстуры превью и тестов. Страница /sales ходит в GET /requests?kind=sell.
import type { WarehouseUnit } from './mockWarehouse';

export interface SalesContext {
  userId: string;
  organizationId: string | null;
}

export type SaleType = 'lot' | 'removal';
export type SaleStatus = 'active' | 'fulfilled' | 'expired' | 'cancelled' | 'blocked';

export interface SaleItem {
  id: string;
  warehouse_item_id: string;
  title: string;
  quantity: number;
  free_quantity: number;
  unit: WarehouseUnit;
  price_per_unit: number;
  min_quantity: number;
  site_name: string;
}

export interface Sale {
  id: string;
  sale_type: SaleType;
  status: SaleStatus;
  deadline_at: string | null;
  has_deals: boolean;
  has_active_deals: boolean;
  items: SaleItem[];
  created_at: string;
}

export type SaleTypeFilter = 'all' | SaleType;
export type SaleStatusFilter = 'all' | SaleStatus;

export interface SalesQuery {
  sale_type?: SaleTypeFilter;
  status?: SaleStatusFilter;
}

export type SalesLoader = (
  context: SalesContext,
  query: SalesQuery,
  signal: AbortSignal,
) => Promise<Sale[]>;

export const SALE_TYPE_LABELS: Record<SaleType, string> = {
  lot: 'Лот',
  removal: 'Заявка на вывоз',
};

// Подписи статусов — «Лоты» §1.3 и «Заявка на вывоз» §1.3. «Истекла» только у вывоза.
export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  active: 'Активна',
  fulfilled: 'Выполнена',
  expired: 'Истекла',
  cancelled: 'Отменена',
  blocked: 'Заблокирована',
};

export const SALE_TYPE_FILTERS: { value: SaleTypeFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'lot', label: 'Лоты' },
  { value: 'removal', label: 'Заявки на вывоз' },
];

export const SALE_STATUS_FILTERS: { value: SaleStatusFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'active', label: 'Активна' },
  { value: 'expired', label: 'Истекла' },
  { value: 'fulfilled', label: 'Выполнена' },
  { value: 'cancelled', label: 'Отменена' },
  { value: 'blocked', label: 'Заблокирована' },
];

export const UNPUBLISH_LOCKED_HINT = 'Нельзя снять: по лоту есть активные сделки';
export const REMOVAL_UNPUBLISH_LOCKED_HINT = 'Нельзя снять: по заявке есть активные сделки';

export function unpublishLockedHint(saleType: SaleType): string {
  return saleType === 'removal' ? REMOVAL_UNPUBLISH_LOCKED_HINT : UNPUBLISH_LOCKED_HINT;
}

function ownerOf(context: SalesContext) {
  return context.organizationId
    ? { owner_user_id: null as string | null, owner_org_id: context.organizationId }
    : { owner_user_id: context.userId, owner_org_id: null as string | null };
}

export function mockSales(context: SalesContext): Sale[] {
  const prefix = context.organizationId ?? context.userId;
  const siteA = context.organizationId ? 'Склад организации «Южный»' : 'Склад «Южный»';
  const siteB = context.organizationId ? 'База организации «Северная»' : 'База «Северная»';
  void ownerOf(context);

  return [
    {
      id: `${prefix}-104`,
      sale_type: 'lot',
      status: 'active',
      deadline_at: null,
      has_deals: false,
      has_active_deals: false,
      created_at: '2026-11-26T10:00:00Z',
      items: [
        {
          id: `${prefix}-104-i1`,
          warehouse_item_id: `${prefix}-brick`,
          title: 'Кирпич облицовочный М150 (красный)',
          quantity: 1200,
          free_quantity: 1200,
          unit: 'pcs',
          price_per_unit: 28.5,
          min_quantity: 100,
          site_name: siteA,
        },
      ],
    },
    {
      id: `${prefix}-103`,
      sale_type: 'lot',
      status: 'active',
      deadline_at: null,
      has_deals: true,
      has_active_deals: true,
      created_at: '2026-11-24T09:00:00Z',
      items: [
        {
          id: `${prefix}-103-i1`,
          warehouse_item_id: `${prefix}-cement`,
          title: 'Цемент ПЦ 500 Д0 (мешки 50 кг)',
          quantity: 120,
          free_quantity: 85,
          unit: 'bag',
          price_per_unit: 490,
          min_quantity: 10,
          site_name: siteB,
        },
        {
          id: `${prefix}-103-i2`,
          warehouse_item_id: `${prefix}-sand`,
          title: 'Песок строительный сеяный (мешки 50 кг)',
          quantity: 60,
          free_quantity: 60,
          unit: 'bag',
          price_per_unit: 210,
          min_quantity: 5,
          site_name: siteB,
        },
      ],
    },
    {
      id: `${prefix}-98`,
      sale_type: 'lot',
      status: 'cancelled',
      deadline_at: null,
      has_deals: false,
      has_active_deals: false,
      created_at: '2026-11-20T12:00:00Z',
      items: [
        {
          id: `${prefix}-98-i1`,
          warehouse_item_id: `${prefix}-rebar`,
          title: 'Арматура А500С 12 мм',
          quantity: 4.5,
          free_quantity: 4.5,
          unit: 't',
          price_per_unit: 52000,
          min_quantity: 0.5,
          site_name: siteA,
        },
      ],
    },
    {
      id: `${prefix}-95`,
      sale_type: 'lot',
      status: 'fulfilled',
      deadline_at: null,
      has_deals: true,
      has_active_deals: false,
      created_at: '2026-11-18T08:00:00Z',
      items: [
        {
          id: `${prefix}-95-i1`,
          warehouse_item_id: `${prefix}-tile`,
          title: 'Плитка тротуарная 300×300',
          quantity: 80,
          free_quantity: 0,
          unit: 'm2',
          price_per_unit: 890,
          min_quantity: 10,
          site_name: siteB,
        },
      ],
    },
    {
      id: `${prefix}-116`,
      sale_type: 'removal',
      status: 'active',
      deadline_at: '2026-12-16T18:00:00+04:00',
      has_deals: true,
      has_active_deals: true,
      created_at: '2026-11-27T10:00:00Z',
      items: [
        {
          id: `${prefix}-116-i1`,
          warehouse_item_id: `${prefix}-facing-brick`,
          title: 'Кирпич облицовочный М150',
          quantity: 1200,
          free_quantity: 1200,
          unit: 'pcs',
          price_per_unit: 28.5,
          min_quantity: 100,
          site_name: siteA,
        },
      ],
    },
    {
      id: `${prefix}-88`,
      sale_type: 'removal',
      status: 'expired',
      deadline_at: '2026-12-01T09:00:00+04:00',
      has_deals: false,
      has_active_deals: false,
      created_at: '2026-11-12T09:00:00Z',
      items: [
        {
          id: `${prefix}-88-i1`,
          warehouse_item_id: `${prefix}-pavers`,
          title: 'Плитка тротуарная 300×300',
          quantity: 240,
          free_quantity: 240,
          unit: 'm2',
          price_per_unit: 650,
          min_quantity: 20,
          site_name: siteB,
        },
      ],
    },
    {
      id: `${prefix}-91`,
      sale_type: 'lot',
      status: 'blocked',
      deadline_at: null,
      has_deals: false,
      has_active_deals: false,
      created_at: '2026-11-15T14:00:00Z',
      items: [
        {
          id: `${prefix}-91-i1`,
          warehouse_item_id: `${prefix}-block`,
          title: 'Газобетонный блок D500 600×300×200',
          quantity: 240,
          free_quantity: 240,
          unit: 'pcs',
          price_per_unit: 185,
          min_quantity: 20,
          site_name: siteA,
        },
      ],
    },
  ];
}

export function filterMockSales(items: Sale[], query: SalesQuery): Sale[] {
  return items.filter((sale) => {
    const byType = !query.sale_type || query.sale_type === 'all' || sale.sale_type === query.sale_type;
    const byStatus = !query.status || query.status === 'all' || sale.status === query.status;
    return byType && byStatus;
  });
}

export function sortSales(items: Sale[]): Sale[] {
  return [...items].sort((a, b) => {
    const activeRank = Number(b.status === 'active') - Number(a.status === 'active');
    if (activeRank !== 0) return activeRank;
    const created = b.created_at.localeCompare(a.created_at);
    if (created !== 0) return created;
    return b.id.localeCompare(a.id);
  });
}

export const loadMockSales: SalesLoader = (context, query, signal) =>
  new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve(sortSales(filterMockSales(mockSales(context), query)));
    }, 350);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });

export function materialTitle(sale: Sale): string {
  const first = sale.items[0]?.title ?? '—';
  const extra = sale.items.length - 1;
  return extra > 0 ? `${first} + ещё ${extra}` : first;
}

export function formatSaleDeadline(sale: Pick<Sale, 'sale_type' | 'deadline_at'>): string {
  if (sale.sale_type === 'lot' || !sale.deadline_at) return '—';
  const date = new Date(sale.deadline_at);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatCalendarDate(value: string | null): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '—';
}

export function formatClockTime(value: string | null): string {
  const match = /^(\d{2}:\d{2})$/.exec(value ?? '');
  return match ? match[1] : '—';
}

export function displaySaleNumber(id: string): string {
  const tail = id.split('-').at(-1) ?? id;
  return `№ ${tail}`;
}
