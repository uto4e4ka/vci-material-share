import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../src/api/client.ts';
import { getSales, salesForContext } from '../src/api/salesList.ts';
import {
  SALE_STATUS_LABELS,
  SALE_TYPE_LABELS,
  displaySaleNumber,
  filterMockSales,
  formatSaleDeadline,
  loadMockSales,
  materialTitle,
  mockSales,
  sortSales,
} from '../src/data/mockSales.ts';

const personal = { userId: 'fictional-user', organizationId: null };

test('mock sales isolate personal and organization contexts', () => {
  const personalSales = mockSales(personal);
  const orgSales = mockSales({ userId: 'fictional-user', organizationId: 'org-a' });
  assert.notEqual(personalSales[0].id, orgSales[0].id);
  assert.ok(personalSales[0].items[0].site_name.includes('Южный'));
  assert.ok(orgSales[0].items[0].site_name.includes('организации'));
});

test('status and sale_type labels match §1.3 / §8.1', () => {
  assert.deepEqual(SALE_STATUS_LABELS, {
    active: 'Активна',
    fulfilled: 'Выполнена',
    expired: 'Истекла',
    cancelled: 'Отменена',
    blocked: 'Заблокирована',
  });
  assert.equal(SALE_TYPE_LABELS.lot, 'Лот');
  assert.equal(SALE_TYPE_LABELS.removal, 'Заявка на вывоз');
});

test('lot deadline is always a dash and a removal shows date and time', () => {
  const sales = mockSales(personal);
  for (const sale of sales) {
    if (sale.sale_type === 'lot') assert.equal(formatSaleDeadline(sale), '—');
  }
  const removal = sales.find((sale) => sale.sale_type === 'removal' && sale.status === 'active');
  assert.ok(removal);
  assert.match(formatSaleDeadline(removal), /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
  const expired = sales.find((sale) => sale.status === 'expired');
  assert.ok(expired);
  assert.equal(expired.sale_type, 'removal');
  assert.equal(SALE_STATUS_LABELS[expired.status], 'Истекла');
});

test('multi-item lot shows first title and ещё N only in the list title helper', () => {
  const multi = mockSales(personal).find((sale) => sale.items.length > 1);
  assert.ok(multi);
  assert.match(materialTitle(multi), /\+ ещё 1$/);
  assert.equal(multi.items.length, 2);
});

test('filters combine by AND and default to all', () => {
  const all = mockSales(personal);
  assert.equal(filterMockSales(all, {}).length, all.length);
  assert.equal(filterMockSales(all, { sale_type: 'all', status: 'all' }).length, all.length);
  assert.equal(filterMockSales(all, { sale_type: 'lot', status: 'active' }).length, 2);
  assert.equal(filterMockSales(all, { sale_type: 'removal' }).length, 2);
  assert.equal(filterMockSales(all, { sale_type: 'removal', status: 'expired' }).length, 1);
  assert.equal(filterMockSales(all, { status: 'cancelled' }).length, 1);
});

test('active sales stay first, then newer created_at', () => {
  const sorted = sortSales(mockSales(personal));
  assert.equal(sorted[0].status, 'active');
  assert.equal(sorted[1].status, 'active');
  assert.ok(sorted[0].created_at >= sorted[1].created_at);
});

test('display number uses the id tail without HTML', () => {
  assert.equal(displaySaleNumber('user-104'), '№ 104');
  const title = materialTitle(mockSales(personal)[0]);
  assert.equal(title.includes('<'), false);
});

test('changing context can cancel the pending mock load', async () => {
  const controller = new AbortController();
  const pending = loadMockSales(personal, { sale_type: 'all', status: 'all' }, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

const ownUser = { userId: 'user-1', organizationId: null };
const ownOrg = { userId: 'user-1', organizationId: 'org-1' };

function saleItem(overrides: Record<string, unknown> = {}) {
  return {
    id: 'item-1',
    warehouse_item_id: 'wh-1',
    price_per_unit: '350.00',
    min_quantity: 5,
    title: 'Кирпич облицовочный М150',
    quantity: 1200,
    unit: 'PCS',
    free_quantity: 1200,
    site_id: 'site-1',
    site_name: 'Склад «Южный»',
    ...overrides,
  };
}

function saleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'sale-1',
    kind: 'SELL',
    status: 'ACTIVE',
    sale_type: 'LOT',
    owner_user_id: 'user-1',
    owner_org_id: null,
    created_by: 'user-1',
    created_at: '2026-11-20T12:00:00Z',
    updated_at: '2026-11-20T12:00:00Z',
    pickup_available: true,
    delivery_available: false,
    has_deals: false,
    has_active_deals: false,
    items: [saleItem()],
    ...overrides,
  };
}

test('live list reads request status labels and treats a lot deadline as a dash', () => {
  const [sale] = salesForContext([saleRow({ request_status: 'FULFILLED', status: 'ACTIVE' })], ownUser);
  assert.equal(sale.status, 'fulfilled');
  assert.equal(SALE_STATUS_LABELS[sale.status], 'Выполнена');
  assert.equal(sale.sale_type, 'lot');
  assert.equal(formatSaleDeadline(sale), '—');
  assert.equal(sale.items[0].unit, 'pcs');
  assert.equal(sale.items[0].price_per_unit, 350);
});

test('deadline_at decides the kind even when sale_type disagrees', () => {
  const removal = salesForContext([
    saleRow({ deadline_at: '2026-12-05T18:00:00+03:00', sale_type: 'LOT' }),
  ], ownUser)[0];
  assert.equal(removal.sale_type, 'removal');
  assert.match(formatSaleDeadline(removal), /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);

  const lot = salesForContext([
    saleRow({ deadline_at: null, sale_type: 'REMOVAL' }),
  ], ownUser)[0];
  assert.equal(lot.sale_type, 'lot');
  assert.equal(formatSaleDeadline(lot), '—');
});

test('sale_type is used only when the response omits deadline_at', () => {
  const row = saleRow({ sale_type: 'REMOVAL' });
  const [sale] = salesForContext([row], ownUser);
  assert.equal(sale.sale_type, 'removal');
  assert.equal(sale.deadline_at, null);
  assert.equal(formatSaleDeadline(sale), '—');
});

test('foreign sales are dropped and the server order stays', () => {
  const rows = [
    saleRow({ id: 'cancelled', status: 'CANCELLED', created_at: '2026-11-01T00:00:00Z' }),
    saleRow({ id: 'foreign', owner_user_id: 'other-user', status: 'ACTIVE', items: [] }),
    saleRow({ id: 'active', status: 'ACTIVE', created_at: '2026-11-02T00:00:00Z' }),
    saleRow({ id: 'cancelled' }),
  ];
  const sales = salesForContext(rows, ownUser);
  assert.deepEqual(sales.map((sale) => sale.id), ['cancelled', 'active']);
  assert.equal(sales[0].status, 'cancelled');
});

test('organization context keeps only that organization', () => {
  const rows = [
    saleRow({ id: 'personal' }),
    saleRow({ id: 'org', owner_user_id: null, owner_org_id: 'org-1', items: [saleItem({ title: '<b>Цемент</b>' })] }),
    saleRow({ id: 'other-org', owner_user_id: null, owner_org_id: 'org-2' }),
  ];
  assert.deepEqual(salesForContext(rows, ownOrg).map((sale) => sale.id), ['org']);
  assert.equal(salesForContext(rows, ownOrg)[0].items[0].title, '<b>Цемент</b>');
  assert.deepEqual(salesForContext(rows, ownUser).map((sale) => sale.id), ['personal']);
});

test('an empty array is an empty list and a wrapped payload is rejected', () => {
  assert.deepEqual(salesForContext([], ownUser), []);
  assert.throws(() => salesForContext({ items: [] }, ownUser), /Некорректный ответ списка продаж/);
  const [expired] = salesForContext([saleRow({ status: 'EXPIRED', deadline_at: '2026-12-01T09:00:00+04:00' })], ownUser);
  assert.equal(expired.status, 'expired');
  assert.equal(expired.sale_type, 'removal');
  assert.equal(SALE_STATUS_LABELS[expired.status], 'Истекла');
});

async function withFetch(
  impl: typeof fetch,
  run: () => Promise<void>,
) {
  const original = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

test('GET sales uses kind=sell and sends the organization header only for an organization', async () => {
  const seen: { url: string; headers: Headers; credentials: RequestCredentials | undefined; method: string }[] = [];
  await withFetch(async (input, init) => {
    seen.push({
      url: String(input),
      headers: new Headers(init?.headers),
      credentials: init?.credentials,
      method: init?.method ?? 'GET',
    });
    return new Response(JSON.stringify([]), { status: 200 });
  }, async () => {
    const signal = new AbortController().signal;
    await getSales(ownUser, { sale_type: 'all', status: 'all' }, signal);
    await getSales(ownOrg, { sale_type: 'lot', status: 'active' }, signal);
    await getSales(ownUser, { sale_type: 'removal', status: 'expired' }, signal);
  });

  assert.equal(seen[0].url, '/api/v1/requests?kind=sell');
  assert.equal(seen[0].headers.has('X-Organization-Id'), false);
  assert.equal(seen[0].headers.has('Authorization'), false);
  assert.equal(seen[0].credentials, 'include');
  assert.equal(seen[0].method, 'GET');
  assert.equal(seen[0].url.includes('user-1'), false);

  assert.equal(seen[1].url, '/api/v1/requests?kind=sell&sale_type=lot&status=active');
  assert.equal(seen[1].headers.get('X-Organization-Id'), 'org-1');
  assert.equal(seen[1].headers.has('Authorization'), false);
  assert.equal(seen[2].url, '/api/v1/requests?kind=sell&sale_type=removal&status=expired');
});

test('401 and 403 from the sales list stay API errors', async () => {
  for (const status of [401, 403]) {
    await withFetch(async () => new Response(JSON.stringify({ message: 'Нет доступа' }), { status }), async () => {
      await assert.rejects(getSales(ownUser, {}, new AbortController().signal), (error) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.status, status);
        return true;
      });
    });
  }
});

test('changing context aborts the previous sales request', async () => {
  await withFetch(async (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }), async () => {
    const controller = new AbortController();
    const pending = getSales(ownUser, {}, controller.signal);
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
  });
});
