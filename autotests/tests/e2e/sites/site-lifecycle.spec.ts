import { test, expect } from '../../../fixtures/test';
import { SitesListPage } from '../../../pages/SitesListPage';
import { createSiteViaApi, type SiteDto } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

test.describe('Деактивация и активация площадки (J4)', () => {
  test('SITE-DEA-02/03 [К] деактивация: строка остаётся в списке со статусом «Неактивна», записи не удалены', async ({ page, sitesApi, tracker }) => {
    const site = await createSiteViaApi(sitesApi, tracker);
    const list = new SitesListPage(page);

    await list.goto();
    await expect(list.statusBadge(site.name)).toHaveText('Активна');

    const response = await sitesApi.deactivate(site.id);
    expect(response.status()).toBe(200);
    expect(((await response.json()) as SiteDto).is_active).toBe(false);

    await page.reload();
    await list.waitLoaded();
    await expect(list.row(site.name)).toBeVisible();           
    await expect(list.statusBadge(site.name)).toHaveText('Неактивна');

    const stored = await sitesApi.get(site.id);
    expect(stored.status()).toBe(200);
    expect(((await stored.json()) as SiteDto).is_active).toBe(false);

    await list.filter('Активные').click();
    await expect(list.row(site.name)).toHaveCount(0);
    await list.filter('Неактивные').click();
    await expect(list.row(site.name)).toBeVisible();
  });

  test('SITE-DEA-14 [О] активация возвращает статус «Активна»', async ({ page, sitesApi, tracker }) => {
    const site = await createSiteViaApi(sitesApi, tracker, { active: false });
    const list = new SitesListPage(page);

    await list.goto();
    await expect(list.statusBadge(site.name)).toHaveText('Неактивна');

    const response = await sitesApi.activate(site.id);
    expect(response.status()).toBe(200);
    expect(((await response.json()) as SiteDto).is_active).toBe(true);

    await page.reload();
    await list.waitLoaded();
    await expect(list.statusBadge(site.name)).toHaveText('Активна');
  });

  test('SITE-EDT-10 [О] правка названия неактивной площадки не меняет её статус', async ({ sitesApi, tracker }) => {
    const site = await createSiteViaApi(sitesApi, tracker, { active: false });
    const newName = uniqueName('renamed');
    tracker.trackName(newName);

    const response = await sitesApi.patch(site.id, { name: newName });
    expect(response.status()).toBe(200);
    const updated = (await response.json()) as SiteDto;
    expect(updated.name).toBe(newName);
    expect(updated.is_active).toBe(false);
  });

});
