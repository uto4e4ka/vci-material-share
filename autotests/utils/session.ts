import type { Role } from '../fixtures/sites-users';
import { getAccessToken } from './keycloak';

export async function storageStateFor(role: Exclude<Role, 'guest'>, baseURL: string) {
  const url = new URL(baseURL);
  const token = await getAccessToken(role);
  return {
    cookies: [
      {
        name: 'ACCESS_TOKEN',
        value: token,
        domain: url.hostname,
        path: '/',
        expires: -1,
        httpOnly: true,
        secure: url.protocol === 'https:',
        sameSite: 'Lax' as const,
      },
    ],
    origins: [],
  };
}
