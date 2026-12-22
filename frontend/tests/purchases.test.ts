import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPurchase, leaves, localDate, type PurchaseDraft } from '../src/market/purchases.ts';
import { dateTime, money, positiveAmount, quantity } from '../src/market/format.ts';

const now = new Date(2026, 11, 22, 23, 30);
const categories = [
  { id: 1, name: 'Стены', slug: 'walls', parent_id: null },
  { id: 2, name: 'Кирпич', slug: 'brick', parent_id: 1 },
  { id: 3, name: 'Блоки', slug: 'blocks', parent_id: 1 },
];
const draft: PurchaseDraft = {
  point: { lat: 53.2, lon: 50.1 }, radius: 20, deadline: '2026-12-24T11:00',
  date: '2026-12-23', time: '', comment: '  На склад  ',
  items: [{ category: '2', quantity: '2,50', unit: 't' }],
};
function build(patch: Partial<PurchaseDraft>) {
  return buildPurchase({ ...draft, ...patch }, categories, now);
}

test('Закупка сохраняет местную дату и отправляет срок с часовым смещением, без полей продажи', () => {
  const body = build({}).body;
  assert.equal(Date.parse(body!.deadline_at), new Date(2026, 11, 24, 11).getTime());
  assert.match(build({ deadline: '2026-12-24T00:01' }).body!.deadline_at, /^2026-12-24T00:01/);
  assert.deepEqual(JSON.parse(JSON.stringify(body)), {
    location: draft.point, radius_km: 20, deadline_at: body!.deadline_at,
    desired_date: '2026-12-23', comment: 'На склад', items: [{ category_id: 2, quantity: 2.5, unit: 't' }],
  });
  assert.equal(build({ time: '09:30' }).body?.desired_time, '09:30');
  assert.equal(localDate(new Date(2026, 11, 22, 0, 1)), '2026-12-22');
});

test('Запрещены истёкший срок, дата вне периода, неверное время и отсутствие точки', () => {
  for (const patch of [
    { deadline: '2026-12-22T23:30' }, { deadline: '' }, { date: '2026-12-21' }, { date: '2026-12-25' },
    { date: 'bad' }, { time: '24:00' }, { point: null }, { radius: 1.5 }, { radius: 101 }, { items: [] },
  ]) assert.ok(build(patch).error, JSON.stringify(patch));
  assert.ok(build({ date: '2026-12-22' }).body);
  assert.ok(build({ date: '2026-12-24' }).body);
});

test('Только конечные категории, каждую можно указать один раз даже с разными единицами', () => {
  assert.deepEqual(leaves(categories).map(item => item.id), [2, 3]);
  const item = draft.items[0];
  for (const category of ['1', '999', '']) assert.ok(build({ items: [{ ...item, category }] }).error);
  assert.ok(build({ items: [item, { ...item, unit: 'kg' }] }).error);
  assert.equal(build({ items: [item, { ...item, category: '3' }] }).body?.items.length, 2);
});

test('Количество и форматирование денежных значений, дат и единиц', () => {
  for (const raw of ['0', '0,00', '-1', '100000000', '1e3', '1.234', '', 'NaN']) {
    assert.equal(positiveAmount(raw), null);
    assert.ok(build({ items: [{ ...draft.items[0], quantity: raw }] }).error);
  }
  assert.equal(quantity(1.25, 'm2'), '1,25 м²');
  assert.equal(money(15.95), '15,95 ₽');
  assert.equal(dateTime('invalid'), '—');
});
