import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAuthState } from '../src/auth/authState.ts';

test('state generation works with HTTP-compatible Crypto without randomUUID', () => {
  const httpCrypto = { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) };
  assert.equal('randomUUID' in httpCrypto, false);
  const first = createAuthState(httpCrypto);
  assert.match(first, /^[0-9a-f]{64}$/);
  assert.notEqual(first, createAuthState(httpCrypto));
});

test('failure of cryptographic randomness stops login instead of using weak randomness', () => {
  const unavailable = { getRandomValues: () => { throw new Error('Crypto unavailable'); } };
  assert.throws(() => createAuthState(unavailable), /Crypto unavailable/);
});
