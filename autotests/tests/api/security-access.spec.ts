
import { test, expect, request as playwrightRequest } from '@playwright/test';

function requireEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Не задан CI secret или переменная окружения: ${name}`);
  }

  return value;
}

const API_URL = requireEnv('API_URL');
const KEYCLOAK_URL = requireEnv('KEYCLOAK_URL');
const KC_REALM = requireEnv('KC_REALM');
const KC_CLIENT_ID = requireEnv('KC_CLIENT_ID');

async function getAccessToken(
  username: string,
  password: string
): Promise<string> {
  const keycloak = await playwrightRequest.newContext();

  try {
    const response = await keycloak.post(
      `${KEYCLOAK_URL}/realms/${KC_REALM}/protocol/openid-connect/token`,
      {
        form: {
          grant_type: 'password',
          client_id: KC_CLIENT_ID,
          client_secret: requireEnv('KC_CLIENT_SECRET'),
          username,
          password,
        },
      }
    );

    expect(
      response.status(),
      'Keycloak должен выдать токен тестовому пользователю'
    ).toBe(200);

    const body = await response.json();

    expect(body.access_token).toBeTruthy();

    return body.access_token as string;
  } finally {
    await keycloak.dispose();
  }
}

test.describe('SECURITY: Защита API от несанкционированного доступа', () => {

  test('SEC-01: POST /sites без JWT возвращает 401', async () => {
    const api = await playwrightRequest.newContext({
      baseURL: API_URL,
    });

    try {
      const response = await api.post('/api/v1/sites', {
        data: {
          name: 'Security test site',
          address_text: 'Test address',
          location: {
            lat: 55.75,
            lon: 37.62,
          },
        },
      });

      expect(response.status()).toBe(401);
    } finally {
      await api.dispose();
    }
  });

  test('SEC-02: POST /warehouse/items без JWT возвращает 401', async () => {
    const api = await playwrightRequest.newContext({
      baseURL: API_URL,
    });

    try {
      const response = await api.post('/api/v1/warehouse/items', {
        data: {
          title: 'Кирпич красный М150',
          description: 'Тестовая позиция',
          condition: 'NEW',
          quantity: 100,
          unit: 'PCS',
          category_id: 2,
          length_cm: 25,
          width_cm: 12,
          height_cm: 6,
          weight_per_unit_kg: 3.5,
          volume_per_unit_m3: 0.0018,
          site_id: '94527d48-cf85-41b7-8a81-2b7b260c31d0',
          storage_conditions: 'сухое место',
          loading_required: false,
          unloading_required: false,
          photos: [
            {
              url: 'http://localhost:9000/product-images/products/user/26a65770-8cc1-435f-85e6-565c862dc4b1/2074f916-7815-40ee-9794-3154752d8a8f.jpg',
              sort_order: 0,
            },
          ],
        },
      });

      expect(response.status()).toBe(401);
    } finally {
      await api.dispose();
    }
  });

  // SEC-03: пользователь A не может получить чужую площадку пользователя B
  test('SEC-03: пользователь A не может получить площадку пользователя B', async () => {
    const emailA = requireEnv('U1_EMAIL');
    const passwordA = requireEnv('U1_PASSWORD');
    const siteBId = requireEnv('SECURITY_USER_B_SITE_ID');

    const tokenA = await getAccessToken(emailA, passwordA);

    const api = await playwrightRequest.newContext({
      baseURL: API_URL,
      extraHTTPHeaders: {
        Cookie: `ACCESS_TOKEN=${tokenA}`,
      },
    });

    try {
      const response = await api.get(`/api/v1/sites/${siteBId}`);

      expect(response.status()).toBe(404);

      const responseText = await response.text();

      expect(responseText).not.toContain('owner_user_id');
      expect(responseText).not.toContain('address_text');
    } finally {
      await api.dispose();
    }
  });

  test('SEC-04: пользователь A не может изменить площадку пользователя B (PATCH)', async () => {
  const tokenA = await getAccessToken(requireEnv('U1_EMAIL'), requireEnv('U1_PASSWORD'));
  const siteBId = requireEnv('SECURITY_USER_B_SITE_ID');

  const api = await playwrightRequest.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { Cookie: `ACCESS_TOKEN=${tokenA}` },
  });

  try {
    const response = await api.patch(`/api/v1/sites/${siteBId}`, {
      data: { name: 'Hacked by user A' }
    });
    
    // Ожидаем 404 (или 403), но не 200!
    expect(response.status()).toBe(404); 
  } finally {
    await api.dispose();
  }
});

});
