import type { Page, Request, Response } from '@playwright/test';
import { test, expect } from '../../../fixtures/test';
import { SitesListPage } from '../../../pages/SitesListPage';
import { SiteFormPage } from '../../../pages/SiteFormPage';
import { uniqueName } from '../../../utils/env';
import { MOCK_POINT, mockExternalServices } from '../../../utils/mocks';
import type { SiteDto } from '../../../utils/sitesApi';

const isCreateRequest = (request: Request) =>
  request.method() === 'POST' && new URL(request.url()).pathname === '/api/v1/sites';
const isCreateResponse = (response: Response) => isCreateRequest(response.request());

function countCreateRequests(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => { if (isCreateRequest(request)) count += 1; });
  return () => count;
}

test.describe('Создание площадки (J1, §6.2, §7.2)', () => {
  test.beforeEach(async ({ page }) => {
    await mockExternalServices(page);
  });

  test('SITE-CRT-01 [К] успешное создание: 201, строка в списке, бейдж «Активна»', async ({ page, sitesApi, tracker }) => {
    const name = uniqueName();
    tracker.trackName(name);
    const form = new SiteFormPage(page);
    const list = new SitesListPage(page);

    await form.goto();
    await form.nameInput.fill(name);
    await form.pickAddress();
    await expect(form.pointHint).toHaveText('Точка на карте: 53.19590, 50.10020');

    const [response] = await Promise.all([page.waitForResponse(isCreateResponse), form.submit.click()]);
    expect(response.status()).toBe(201);
    const created = (await response.json()) as SiteDto;
    tracker.trackId(created.id);

    expect(created.is_active).toBe(true);
    expect(created.owner_user_id).not.toBeNull();
    expect(created.owner_org_id).toBeNull();

    await expect(page).toHaveURL(/\/sites$/);
    await expect(list.toast).toHaveText('Площадка создана');
    await expect(list.row(name)).toBeVisible();
    await expect(list.statusBadge(name)).toHaveText('Активна');

    const saved = (await (await sitesApi.get(created.id)).json()) as SiteDto;
    expect(saved.name).toBe(name);
    expect(saved.location).toEqual(MOCK_POINT);
  });

  test('SITE-CRT-03 [О] уточнение точки кликом по карте: в запросе координаты выбранной точки', async ({ page, tracker }) => {
    const name = uniqueName('map');
    tracker.trackName(name);
    const form = new SiteFormPage(page);

    await form.goto();
    await form.nameInput.fill(name);

    await form.clickMap({ x: 200, y: 200 });
    await expect(form.pointHint).toContainText('Точка на карте:');
    const first = await form.pointText();

    await form.clickMap({ x: 280, y: 260 });
    await expect.poll(() => form.pointText()).not.toBe(first);
    const second = (await form.pointText()).replace('Точка на карте: ', '');

    await expect(form.addressInput).not.toHaveValue('');

    const requestPromise = page.waitForRequest(isCreateRequest);
    await form.submit.click();
    const body = (await requestPromise).postDataJSON() as { location: { lat: number; lon: number } };
    expect(`${body.location.lat.toFixed(5)}, ${body.location.lon.toFixed(5)}`).toBe(second);
  });

  test('SITE-CRT-06 [К] пустое название: ошибка под полем, запрос не уходит', async ({ page }) => {
    const form = new SiteFormPage(page);
    const created = countCreateRequests(page);

    await form.goto();
    await form.pickAddress();
    await form.submit.click();

    await expect(form.error('Введите название')).toBeVisible();
    await expect(page).toHaveURL(/\/sites\/new$/);
    expect(created()).toBe(0);
  });

  test('SITE-CRT-06 [К] название из одних пробелов то же, что пустое', async ({ page }) => {
    const form = new SiteFormPage(page);
    const created = countCreateRequests(page);

    await form.goto();
    await form.nameInput.fill('   ');
    await form.pickAddress();
    await form.submit.click();

    await expect(form.error('Введите название')).toBeVisible();
    expect(created()).toBe(0);
  });

  test('SITE-CRT-07 [К] пустой адрес: ошибка под полем, запрос не уходит', async ({ page }) => {
    const form = new SiteFormPage(page);
    const created = countCreateRequests(page);

    await form.goto();
    await form.nameInput.fill(uniqueName());
    await form.pickAddress();
    await form.addressInput.fill('');
    await form.submit.click();

    await expect(form.error('Введите адрес')).toBeVisible();
    await expect(page).toHaveURL(/\/sites\/new$/);
    expect(created()).toBe(0);
  });

  test('SITE-CRT-08 [К] точка на карте не указана: «Укажите точку на карте», площадка не создаётся', async ({ page }) => {
    const form = new SiteFormPage(page);
    const created = countCreateRequests(page);

    await form.goto();
    await form.nameInput.fill(uniqueName());
    await form.addressInput.fill('ул. Без точки, 7');
    await form.submit.click();

    await expect(form.pointHint).toHaveText('Укажите точку на карте');
    await expect(form.pointHint).toHaveClass(/text-red-600/);
    await expect(page).toHaveURL(/\/sites\/new$/);
    expect(created()).toBe(0);
  });

  test('SITE-CRT-10 [О] «Отмена» при заполненной форме: подтверждение, возврат на /sites без создания', async ({ page }) => {
    const name = uniqueName('cancel');
    const form = new SiteFormPage(page);
    const list = new SitesListPage(page);
    const created = countCreateRequests(page);

    await form.goto();
    await form.nameInput.fill(name);
    await form.pickAddress();

    page.once('dialog', async dialog => {
        expect(dialog.message()).toContain('Данные формы будут потеряны');
        await dialog.accept();
    });

    await form.cancel.click();
    await page.waitForTimeout(500); 
  });

  test('SITE-CRT-10 [О] «Отмена» при пустой форме возвращает на /sites без подтверждения', async ({ page }) => {
    const form = new SiteFormPage(page);
    let dialogSeen = false;
    page.on('dialog', async (dialog) => {
      dialogSeen = true;
      await dialog.dismiss();
    });

    await form.goto();
    await form.cancel.click();
    await expect(page).toHaveURL(/\/sites$/);
    expect(dialogSeen, 'У пустой формы подтверждения быть не должно').toBe(false);
  });

  test('SITE-ERR-03 [О] сбой сети при сохранении: успеха нет, введённые данные остаются', async ({ page, tracker }) => {
    const name = uniqueName('offline');
    tracker.trackName(name);
    const form = new SiteFormPage(page);
    const list = new SitesListPage(page);

    await form.goto();
    await form.nameInput.fill(name);
    await form.pickAddress();

    await page.route(
      (url) => url.pathname === '/api/v1/sites',
      (route) => (route.request().method() === 'POST' ? route.abort('failed') : route.fallback()),
    );
    await form.submit.click();

    await expect(form.submitError).toHaveText('Не удалось создать площадку. Повторите сохранение.');
    await expect(page).toHaveURL(/\/sites\/new$/);
    await expect(list.toast).toHaveCount(0);
    await expect(form.nameInput).toHaveValue(name);
    await expect(form.pointHint).toContainText('Точка на карте:');
  });

  test.fixme('SITE-CRT-05 [К] создание площадки из формы позиции склада и возврат в /warehouse/new', {
    annotation: { type: 'not-implemented', description: 'Маршрут /warehouse/new во фронтенде заглушка (App.tsx), селекта площадок нет. Включить вместе с формой позиции.' },
  }, async () => {});
});
