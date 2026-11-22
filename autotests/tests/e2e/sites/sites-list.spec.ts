import { test, expect } from '../../../fixtures/test';
import { SitesListPage } from '../../../pages/SitesListPage';
import { createSiteViaApi } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

const LIST_URL = /\/api\/v1\/sites(\?.*)?$/;

test.describe('Список «Мои площадки» (§7.1)', () => {
  test('SITE-LST-01 [К] колонки, статусы «Активна» / «Неактивна», кнопка «Создать»', async ({ page, sitesApi, tracker }) => {
    const active = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('active') });
    const inactive = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('inactive'), active: false });

    const list = new SitesListPage(page);
    await list.goto();

    await expect(list.columnHeaders).toHaveText(['Название', 'Адрес', 'Число позиций', 'Статус']);
    await expect(list.statusBadge(active.name)).toHaveText('Активна');
    await expect(list.statusBadge(inactive.name)).toHaveText('Неактивна');
    await expect(list.positionsCell(active.name)).toHaveText(/^(\d+|—)$/);
    await expect(list.createLink).toBeVisible();
  });

  test('SITE-LST-01 [К] пункт меню «Мои площадки» подсвечен', async ({ page, isMobile }) => {
    test.skip(isMobile, 'На мобильном меню скрыто за кнопкой: проверка только для десктопа');
    const list = new SitesListPage(page);
    await list.goto();
    await expect(list.menuLink()).toHaveAttribute('aria-current', 'page');
  });

  test('SITE-LST-02 [К] фильтр по статусу: «Все» по умолчанию, «Активные», «Неактивные»', async ({ page, sitesApi, tracker }) => {
    const active = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('active') });
    const inactive = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('inactive'), active: false });

    const list = new SitesListPage(page);
    await list.goto();

    await expect(list.filter('Все')).toHaveAttribute('aria-pressed', 'true');
    await expect(list.row(active.name)).toBeVisible();
    await expect(list.row(inactive.name)).toBeVisible();

    await list.filter('Активные').click();
    await expect(list.row(active.name)).toBeVisible();
    await expect(list.row(inactive.name)).toHaveCount(0);

    await list.filter('Неактивные').click();
    await expect(list.row(inactive.name)).toBeVisible();
    await expect(list.row(active.name)).toHaveCount(0);

    await list.filter('Все').click();
    await expect(list.row(active.name)).toBeVisible();
    await expect(list.row(inactive.name)).toBeVisible();
  });

  test('SITE-LST-02 [О] поиск по названию и сброс фильтра', async ({ page, sitesApi, tracker }) => {
    const first = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('search-a') });
    const second = await createSiteViaApi(sitesApi, tracker, { name: uniqueName('search-b') });

    const list = new SitesListPage(page);
    await list.goto();

    await list.search.fill(first.name);
    await expect(list.row(first.name)).toBeVisible();
    await expect(list.row(second.name)).toHaveCount(0);

    await list.search.fill('нет-такой-площадки-zzz');
    await expect(page.getByText('Нет площадок с такими параметрами')).toBeVisible();
    await page.getByRole('button', { name: 'Сбросить фильтр' }).click();
    await expect(list.row(first.name)).toBeVisible();
    await expect(list.row(second.name)).toBeVisible();
  });

  test('SITE-LST-05 [О] скелетон таблицы, пока идёт загрузка GET /sites', async ({ page, sitesApi, tracker }) => {
    const site = await createSiteViaApi(sitesApi, tracker);

    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await page.route(LIST_URL, async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      await gate;         
      return route.continue();
    });

    const list = new SitesListPage(page);
    await page.goto('/sites');
    await expect(list.loadingStatus).toBeAttached();
    await expect(list.table.locator('tr[aria-hidden="true"]')).toHaveCount(4);

    release();
    await expect(list.row(site.name)).toBeVisible();
    await expect(list.loadingStatus).toHaveCount(0);
  });

  test('SITE-LST-06 [О] клик по строке открывает /sites/:id', async ({ page, sitesApi, tracker }) => {
    const site = await createSiteViaApi(sitesApi, tracker);

    const list = new SitesListPage(page);
    await list.goto();
    await list.positionsCell(site.name).click();

    await expect(page).toHaveURL(new RegExp(`/sites/${site.id}$`));
    await expect(page.getByRole('heading', { name: site.name })).toBeVisible();
  });

  test('SITE-LST-07 [О] кнопка «Создать» открывает пустую форму', async ({ page, isMobile }) => {
    const list = new SitesListPage(page);
    await list.goto();
    await list.createLink.click();

    await expect(page).toHaveURL(/\/sites\/new$/);
    await expect(page.getByRole('heading', { name: 'Новая площадка', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Название', { exact: true })).toHaveValue('');
    if (!isMobile) await expect(list.menuLink()).toHaveAttribute('aria-current', 'page');
  });

  test('SITE-LST-08 [О] в списке нет действия «Удалить»', async ({ page, sitesApi, tracker }) => {
    await createSiteViaApi(sitesApi, tracker);

    const list = new SitesListPage(page);
    await list.goto();

    await expect(page.getByRole('button', { name: /удалить/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /удалить/i })).toHaveCount(0);
  });

  test.fixme('SITE-LST-08 [О] кнопки в строке по статусу: «Деактивировать» / «Активировать»', {
    annotation: { type: 'not-implemented', description: 'ФВ §9.3: кнопок действий в строках списка во фронтенде пока нет (SitesPage.tsx). Включить, когда появятся.' },
  }, async () => {});
});

test.describe('Ошибки загрузки списка (§7.1)', () => {
  test('SITE-ERR-01/02 [К] ошибка загрузки, «Повторить» перезагружает список', async ({ page, sitesApi, tracker }) => {
    const site = await createSiteViaApi(sitesApi, tracker);

    await page.route(LIST_URL, (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"INTERNAL"}' })
        : route.fallback(),
    );

    const list = new SitesListPage(page);
    await page.goto('/sites');
    await expect(list.errorMessage).toBeVisible();
    await expect(list.retryButton).toBeVisible();
    await expect(list.emptyState).toHaveCount(0);

    await page.unroute(LIST_URL);
    await list.retryButton.click();
    await expect(list.row(site.name)).toBeVisible();
    await expect(list.errorMessage).toHaveCount(0);
  });
});

test.describe('Пустой список (§7.1)', () => {
  test.use({ userRole: 'u0' });

  test('SITE-LST-03 [О] у пользователя без площадок: текст и кнопка «Создать площадку»', async ({ page }) => {
    const list = new SitesListPage(page);
    await list.goto();

    if ((await list.dataRows.count()) > 0) {
      test.skip(true, 'Предусловие SITE-LST-03 не выполнено: у U0 на стенде есть площадки');
    }

    await expect(list.emptyState).toBeVisible();
    await expect(page.getByText('Площадка — место, где хранятся ваши материалы. Добавьте её, чтобы создать позицию на складе.')).toBeVisible();
    await list.emptyStateCreateLink.click();
    await expect(page).toHaveURL(/\/sites\/new$/);
  });
});
