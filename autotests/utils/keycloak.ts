import { credentialsFor, type Role } from '../fixtures/sites-users';
import { optionalEnv, requireEnv } from './env';

interface CachedToken {
  token: string;
  expiresAtMs: number;
}

// Кэш на воркер: токен живёт 5 минут, поэтому берём новый, когда осталось меньше 2 минут.
const cache = new Map<string, CachedToken>();
const MIN_LIFETIME_MS = 120_000;

function expiresAt(jwt: string): number {
  const payload = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8')) as { exp: number };
  return payload.exp * 1000;
}

export async function getAccessToken(role: Exclude<Role, 'guest'>): Promise<string> {
  const cached = cache.get(role);
  if (cached && cached.expiresAtMs - Date.now() > MIN_LIFETIME_MS) return cached.token;

  const keycloakUrl = optionalEnv('KEYCLOAK_URL') ?? 'http://localhost:8081';
  const realm = optionalEnv('KC_REALM') ?? 'material-share';
  const { email, password } = credentialsFor(role);

  const response = await fetch(`${keycloakUrl}/realms/${realm}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: optionalEnv('KC_CLIENT_ID') ?? 'spring-backend',
      client_secret: requireEnv('KC_CLIENT_SECRET'),
      username: email,
      password,
    }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string; error_description?: string };
    throw new Error(
      `Keycloak не выдал токен для роли ${role}: HTTP ${response.status} ${body.error ?? ''} ${body.error_description ?? ''}`.trim(),
    );
  }

  const { access_token: token } = (await response.json()) as { access_token: string };
  cache.set(role, { token, expiresAtMs: expiresAt(token) });
  return token;
}
