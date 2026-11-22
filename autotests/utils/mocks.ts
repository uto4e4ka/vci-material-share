import type { Page } from '@playwright/test';

export const MOCK_POINT = { lat: 53.1959, lon: 50.1002 };
export const MOCK_ADDRESS_QUERY = 'ул. Тестовая, 1';
export const MOCK_ADDRESS_LABEL = 'ул. Тестовая, 1, Самара, Самарская область';
export const MOCK_REVERSE_LABEL = 'ул. Кликовая, 5, Самара, Самарская область';
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

export async function mockExternalServices(page: Page): Promise<void> {
  await page.route(/nominatim\.openstreetmap\.org\/search/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          lat: String(MOCK_POINT.lat),
          lon: String(MOCK_POINT.lon),
          display_name: MOCK_ADDRESS_LABEL,
          address: { road: 'ул. Тестовая', house_number: '1', city: 'Самара', state: 'Самарская область' },
        },
      ]),
    }),
  );
  await page.route(/nominatim\.openstreetmap\.org\/reverse/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        display_name: MOCK_REVERSE_LABEL,
        address: { road: 'ул. Кликовая', house_number: '5', city: 'Самара', state: 'Самарская область' },
      }),
    }),
  );
  await page.route(/tile\.openstreetmap\.org\//, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL_PNG }),
  );
}
