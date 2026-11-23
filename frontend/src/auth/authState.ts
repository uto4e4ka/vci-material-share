// OAuth state requires unpredictability, not UUID formatting.
// getRandomValues also works on HTTP origins where randomUUID is unavailable.
export function createAuthState(cryptoSource: Pick<Crypto, 'getRandomValues'> = globalThis.crypto): string {
  const bytes = new Uint8Array(32);
  cryptoSource.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
