import assert from 'node:assert/strict';
import { test } from 'node:test';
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
    cancelled: 'Отменена',
    blocked: 'Заблокирована',
  });
  assert.equal(SALE_TYPE_LABELS.lot, 'Лот');
  assert.equal(SALE_TYPE_LABELS.removal, 'Заявка на вывоз');
});

test('lot deadline is always a dash', () => {
  for (const sale of mockSales(personal)) {
    if (sale.sale_type === 'lot') assert.equal(formatSaleDeadline(sale), '—');
  }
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
  assert.equal(filterMockSales(all, { sale_type: 'removal' }).length, 0);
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
