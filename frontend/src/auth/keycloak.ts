// Адреса Keycloak для входа и регистрации (Authorization Code Flow).
// Код из Keycloak приходит на /callback, а обменивает его на токены бэкенд.

import { createAuthState } from './authState';

const KEYCLOAK_URL = import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8081';
const KEYCLOAK_REALM = import.meta.env.VITE_KEYCLOAK_REALM ?? 'material-share';
const KEYCLOAK_CLIENT_ID = import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'spring-backend';

const STATE_KEY = 'auth_state';

export const callbackUrl = () => `${window.location.origin}/callback`;

// state защищает от подмены ответа Keycloak: сверяем его на /callback
export function redirectToKeycloak(mode: 'login' | 'register') {
  const state = createAuthState();
  sessionStorage.setItem(STATE_KEY, state);

  const endpoint = mode === 'register' ? 'registrations' : 'auth';
  const params = new URLSearchParams({
    client_id: KEYCLOAK_CLIENT_ID,
    response_type: 'code',
    scope: 'openid email profile',
    redirect_uri: callbackUrl(),
    state,
  });

  window.location.assign(
    `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/${endpoint}?${params}`,
  );
}

export function consumeState(received: string | null): boolean {
  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  return !!expected && expected === received;
}
