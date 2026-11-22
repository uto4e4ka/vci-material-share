import { test, expect } from '../../../fixtures/test';
import { SitesListPage } from '../../../pages/SitesListPage';
import { SiteFormPage } from '../../../pages/SiteFormPage';
import { SitesApi, createSiteViaApi, type SiteDto, type SitesList } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';
import { MOCK_ADDRESS_QUERY, mockExternalServices } from '../../../utils/mocks';
import { storageStateFor } from '../../../utils/session';

const ORG_A_ID = process.env.ORG_A_ID;

test.describe('Изоляция пользователей', () => {
  test('SITE-CRD-03 [К] площадка U1 недоступна U0: 404 по id и нет в его списке', async ({ browser, baseURL, sitesApi, tracker }) => {
    const site = await createSiteViaApi(sitesApi, tracker);

    const u0Context = await browser.newContext({ baseURL, storageState: await storageStateFor('u0', baseURL!) });
    try {
      const u0Api = new SitesApi(u0Context.request);

      const byId = await u0Api.get(site.id);
      expect(byId.status()).toBe(404);              // не 403 и не 200: существование не раскрывается
      expect(await byId.text()).not.toContain(site.name);

      const page = await u0Context.newPage();
      const list = new SitesListPage(page);
      await list.goto();
      await expect(list.row(site.name)).toHaveCount(0);
    } finally {
      await u0Context.close();
    }
  });
});

test.describe('Личный и организационный контексты (§5.2, BR-17)', () => {
  test.skip(!ORG_A_ID, 'Не задан ORG_A_ID: организация «Тест-Орг А», где U1 участник (см. README)');

  test('SITE-CRT-04 / SITE-CTX-02 [К] площадка организации не смешивается с личными: список и доступ по id', async ({ sitesApi, tracker }) => {
    const personal = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('personal') });
    const org = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });

    expect(org.owner_org_id).toBe(ORG_A_ID);
    expect(org.owner_user_id).toBeNull();
    expect(personal.owner_org_id).toBeNull();

    expect((await sitesApi.get(org.id)).status()).toBe(404);                
    expect((await sitesApi.get(personal.id, ORG_A_ID)).status()).toBe(404); 

    const personalList = (await (await sitesApi.list()).json()) as SitesList;
    expect(personalList.items.map((s: SiteDto) => s.id)).toContain(personal.id);
    expect(personalList.items.map((s: SiteDto) => s.id)).not.toContain(org.id);

    const orgList = (await (await sitesApi.list({}, ORG_A_ID)).json()) as SitesList;
    expect(orgList.items.map((s: SiteDto) => s.id)).toContain(org.id);
    expect(orgList.items.map((s: SiteDto) => s.id)).not.toContain(personal.id);
  });

  test('SITE-CTX-09 [К] контекст организации, где пользователь не участник: 403', async ({ sitesApi }) => {
    const stranger = '00000000-0000-4000-8000-00000000dead';
    expect((await sitesApi.list({}, stranger)).status()).toBe(403);
  });

  test('SITE-CTX-01 [К] переключение контекста перезагружает список: видны только площадки выбранного контекста', async ({ page, sitesApi, tracker }) => {
    const personal = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('personal') });
    const org = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });
    const list = new SitesListPage(page);
    const switcher = list.contextSelect;

    await list.goto();
    await expect(list.row(personal.name)).toBeVisible();
    await expect(list.row(org.name)).toHaveCount(0);

    await expect(switcher.locator(`option[value="${ORG_A_ID}"]`)).toBeAttached();
    await switcher.selectOption(ORG_A_ID!);
    await expect(list.row(org.name)).toBeVisible();
    await expect(list.row(personal.name)).toHaveCount(0);

    await switcher.selectOption('personal');
    await expect(list.row(personal.name)).toBeVisible();
    await expect(list.row(org.name)).toHaveCount(0);
  });

  test('SITE-CRT-04 [К] создание в контексте организации через форму: владелец организация', async ({ page, sitesApi, tracker }) => {
    await mockExternalServices(page);
    const name = uniqueName('org-form');
    tracker.trackName(name, ORG_A_ID);
    const list = new SitesListPage(page);
    const form = new SiteFormPage(page);

    await list.goto();
    await expect(list.contextSelect.locator(`option[value="${ORG_A_ID}"]`)).toBeAttached();
    await list.contextSelect.selectOption(ORG_A_ID!);

    await list.createLink.click();
    await expect(form.heading).toBeVisible();
    await form.nameInput.fill(name);
    await form.pickAddress(MOCK_ADDRESS_QUERY);

    const [response] = await Promise.all([
      page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/sites'),
      form.submit.click(),
    ]);
    expect(response.status()).toBe(201);
    const created = (await response.json()) as SiteDto;
    tracker.trackId(created.id, ORG_A_ID);
    expect(created.owner_org_id).toBe(ORG_A_ID);

    await expect(list.row(name)).toBeVisible();
    expect((await sitesApi.get(created.id)).status()).toBe(404);
  });

  test('SITE-CTX-03/04 [К] смена контекста при заполненной форме: подтверждение, «Отмена» сохраняет данные', async ({ page }) => {
    await mockExternalServices(page);
    const name = uniqueName('ctx-form');
    const form = new SiteFormPage(page);
    const list = new SitesListPage(page);

    await list.goto();
    await list.contextSelect.locator(`option[value="${ORG_A_ID}"]`).waitFor({ state: 'attached' });
    await list.createLink.click();
    await form.nameInput.fill(name);

    page.once('dialog', (dialog) => {
      expect(dialog.message()).toBe('Данные формы будут потеряны');
      void dialog.dismiss();
    });
    await list.contextSelect.selectOption(ORG_A_ID!);
    await expect(form.nameInput).toHaveValue(name);
    await expect(list.contextSelect).toHaveValue('personal');

    page.once('dialog', (dialog) => void dialog.accept());
    await list.contextSelect.selectOption(ORG_A_ID!);
    await expect(list.contextSelect).toHaveValue(ORG_A_ID!);
  });
});
