import { expect, type Locator, type Page } from '@playwright/test';

export class SitesListPage {
  readonly section: Locator;
  readonly createLink: Locator;
  readonly table: Locator;
  readonly columnHeaders: Locator;
  readonly dataRows: Locator;
  readonly search: Locator;
  readonly loadingStatus: Locator;
  readonly emptyState: Locator;
  readonly emptyStateCreateLink: Locator;
  readonly errorMessage: Locator;
  readonly retryButton: Locator;
  readonly toast: Locator;
  readonly contextSelect: Locator;

  constructor(readonly page: Page) {
    this.section = page.getByRole('region', { name: 'Мои площадки' });
    this.createLink = this.section.getByRole('link', { name: 'Создать', exact: true });
    this.table = page.getByRole('table', { name: 'Площадки активного контекста' });
    this.columnHeaders = this.table.getByRole('columnheader');
    this.dataRows = this.table.locator('tbody tr');
    this.search = page.getByRole('searchbox', { name: 'Поиск по названию или адресу' });
    this.loadingStatus = page.getByText('Загрузка площадок…');
    this.emptyState = page.getByText('У вас пока нет площадок', { exact: true });
    this.emptyStateCreateLink = page.getByRole('link', { name: 'Создать площадку' });
    this.errorMessage = page.getByText('Не удалось загрузить площадки', { exact: true });
    this.retryButton = page.getByRole('button', { name: 'Повторить', exact: true });
    this.toast = page.getByRole('status').filter({ hasText: 'Площадка создана' });
    this.contextSelect = page.getByRole('banner').getByLabel('Контекст');
  }

  async goto(): Promise<void> {
    await this.page.goto('/sites');
    await this.waitLoaded();
  }

  async waitLoaded(): Promise<void> {
    await expect(this.section).toBeVisible();
    await expect(this.loadingStatus).toHaveCount(0);
  }

  filter(label: 'Все' | 'Активные' | 'Неактивные'): Locator {
    return this.page.getByRole('group', { name: 'Статус площадок' }).getByRole('button', { name: label, exact: true });
  }

  row(name: string): Locator {
    return this.dataRows.filter({ hasText: name });
  }

  positionsCell(name: string): Locator {
    return this.row(name).getByRole('cell').nth(1);
  }

  statusBadge(name: string): Locator {
    return this.row(name).getByText(/^(Активна|Неактивна)$/);
  }

  menuLink(): Locator {
    return this.page.getByRole('navigation', { name: 'Основное меню' }).getByRole('link', { name: 'Мои площадки' });
  }
}
