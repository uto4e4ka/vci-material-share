import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../src/api/client.ts';
import { cancelLot } from '../src/api/salesCancel.ts';
import { lotCancellationAction, lotCancellationFailure } from '../src/sales/lotCancellation.ts';

test('cancel sends a cookie-authenticated POST without a body in both contexts', async (t) => {
  const signal = new AbortController().signal;
  const respond: typeof fetch = async () =>
    Response.json({ id: 'lot/1?', status: 'CANCELLED' });
  const fetchMock = t.mock.method(globalThis, 'fetch', respond);

  await cancelLot('lot/1?', null, signal);
  await cancelLot('lot/1?', 'org-1', signal);

  assert.equal(fetchMock.mock.callCount(), 2);
  for (const [index, call] of fetchMock.mock.calls.entries()) {
    const [url, options] = call.arguments;
    assert.ok(options);
    const headers = new Headers(options.headers);
    assert.equal(url, '/api/v1/requests/lot%2F1%3F/cancel');
    assert.equal(options.method, 'POST');
    assert.equal(Object.hasOwn(options, 'body'), false);
    assert.equal(options.credentials, 'include');
    assert.equal(options.signal, signal);
    assert.equal(headers.has('Authorization'), false);
    assert.equal(headers.get('X-Organization-Id'), index === 0 ? null : 'org-1');
  }
});

test('unpublish is shown for an active lot or removal and hidden for expired and admin', () => {
  const lot = { sale_type: 'lot', status: 'active', has_active_deals: false } as const;
  assert.equal(lotCancellationAction(false, lot), 'hidden');
  assert.equal(lotCancellationAction(false, { ...lot, sale_type: 'removal' }), 'hidden');
  for (const status of ['fulfilled', 'cancelled', 'blocked', 'expired'] as const) {
    assert.equal(lotCancellationAction(true, { ...lot, status }), 'hidden');
    assert.equal(lotCancellationAction(true, { ...lot, sale_type: 'removal', status }), 'hidden');
  }
  assert.equal(lotCancellationAction(true, lot), 'available');
  assert.equal(lotCancellationAction(true, { ...lot, sale_type: 'removal' }), 'available');
  assert.equal(lotCancellationAction(true, { ...lot, has_active_deals: true }), 'locked');
  assert.equal(lotCancellationAction(true, { ...lot, sale_type: 'removal', has_active_deals: true }), 'locked');

  const lotWithPastDeals = { ...lot, has_deals: true };
  assert.equal(lotCancellationAction(true, lotWithPastDeals), 'available');
});

const httpFailures = [
  { status: 409, expected: { kind: 'alert', message: 'Нельзя снять: по лоту есть активные сделки' } },
  { status: 403, expected: { kind: 'alert', message: 'Нет доступа' } },
  { status: 401, expected: { kind: 'login' } },
];

for (const { status, expected } of httpFailures) {
  test(`cancel HTTP ${status} maps to the expected page action`, async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'Server error' }, { status }));
    await assert.rejects(cancelLot('lot-1', null, new AbortController().signal), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, status);
      assert.deepEqual(lotCancellationFailure(error), expected);
      return true;
    });
  });
}

test('a network failure maps to the retry message', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(cancelLot('lot-1', null, new AbortController().signal), (error) => {
    assert.deepEqual(lotCancellationFailure(error), {
      kind: 'alert',
      message: 'Не удалось снять лот с публикации. Повторите попытку.',
    });
    return true;
  });
});

test('aborting the controller terminates the pending cancel request', async (t) => {
  t.mock.method(globalThis, 'fetch', (_url, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
    assert.ok(init.signal);
    const signal = init.signal;
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  const controller = new AbortController();
  const pending = cancelLot('lot-1', 'org-1', controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});
