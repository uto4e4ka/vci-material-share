import { expect, type Locator, type Page } from '@playwright/test';
import { MOCK_ADDRESS_LABEL, MOCK_ADDRESS_QUERY } from '../utils/mocks';

/** Форма создания площадки (/sites/new). Внешние сервисы (геокодер, плитки) подменяются в utils/mocks.ts. */
export class SiteFormPage {
  readonly heading: Locator;
  readonly form: Locator;
  readonly nameInput: Locator;
  readonly addressInput: Locator;
  readonly submit: Locator;
  readonly cancel: Locator;
  readonly pointHint: Locator;
  readonly submitError: Locator;
  readonly map: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Новая площадка', level: 1 });
    this.form = page.locator('form');
    this.nameInput = page.getByLabel('Название', { exact: true });
    this.addressInput = page.getByRole('combobox', { name: 'Адрес' });
    this.submit = page.getByRole('button', { name: 'Сохранить' });
    this.cancel = page.getByRole('button', { name: 'Отмена', exact: true });
    this.pointHint = this.form.locator('p').filter({ hasText: /Точка на карте|точку на карте/ });
    this.submitError = this.form.getByRole('alert');
    this.map = page.locator('.leaflet-container');
  }

  async goto(): Promise<void> {
    await this.page.goto('/sites/new');
    await expect(this.heading).toBeVisible({ timeout: 20_000 });
  }

  error(text: string): Locator {
    return this.form.getByText(text, { exact: true });
  }
  
  async pickAddress(query = MOCK_ADDRESS_QUERY): Promise<void> {
    await this.addressInput.fill(query);
    await this.addressInput.press('Enter');
    await this.page.getByRole('option', { name: MOCK_ADDRESS_LABEL }).click();
    await expect(this.addressInput).toHaveValue(MOCK_ADDRESS_LABEL);
  }

  async clickMap(position: { x: number; y: number }): Promise<void> {
    await expect(this.map).toBeVisible();
    await this.map.click({ position });
  }

  async pointText(): Promise<string> {
    return ((await this.pointHint.textContent()) ?? '').trim();
  }
}
