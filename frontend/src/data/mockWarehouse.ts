// Вымышленные данные для превью и тестов. Страница /warehouse ходит в GET /warehouse/items.
export interface WarehouseContext { userId: string; organizationId: string | null }
export type WarehouseUnit = 'kg' | 't' | 'm2' | 'm3' | 'pcs' | 'bag' | 'pallet' | 'l';
export interface WarehouseItem {
  id: string; title: string; category_name: string; quantity: number; unit: WarehouseUnit;
  length_cm: number; width_cm: number; height_cm: number; site_name: string;
  ui_status_label: string; owner_user_id: string | null; owner_org_id: string | null;
}
export interface WarehouseSnapshot { items: WarehouseItem[]; has_active_sites: boolean }
export type WarehouseLoader = (context: WarehouseContext, signal: AbortSignal) => Promise<WarehouseSnapshot>;

export const UNIT_LABELS: Record<WarehouseUnit, string> = {
  kg: 'кг', t: 'т', m2: 'м²', m3: 'м³', pcs: 'шт', bag: 'мешок', pallet: 'паллета', l: 'л',
};

export function mockWarehouse(context: WarehouseContext): WarehouseSnapshot {
  const owner = context.organizationId
    ? { owner_user_id: null, owner_org_id: context.organizationId }
    : { owner_user_id: context.userId, owner_org_id: null };
  const prefix = context.organizationId ?? context.userId;
  const site = context.organizationId ? 'Учебный склад организации' : 'Учебный склад';
  const siteB = context.organizationId ? 'База организации «Северная»' : 'База «Северная»';
  return { has_active_sites: true, items: [
    { id: `${prefix}-brick`, title: 'Кирпич облицовочный М150 (красный)', category_name: 'Кирпич', quantity: 1200, unit: 'pcs',
      length_cm: 25, width_cm: 12, height_cm: 7, site_name: site, ui_status_label: 'свободна', ...owner },
    { id: `${prefix}-cement`, title: 'Цемент ПЦ 500 Д0 (мешки 50 кг)', category_name: 'Сухие смеси', quantity: 120, unit: 'bag',
      length_cm: 50, width_cm: 30, height_cm: 12, site_name: siteB, ui_status_label: 'свободна', ...owner },
    { id: `${prefix}-rebar`, title: 'Арматура А500С 12 мм', category_name: 'Металлопрокат', quantity: 12, unit: 't',
      length_cm: 120, width_cm: 120, height_cm: 600, site_name: site, ui_status_label: 'свободна', ...owner },
    { id: `${prefix}-mix`, title: 'Учебная сухая смесь', category_name: 'Сухие смеси', quantity: 12, unit: 'bag',
      length_cm: 50, width_cm: 30, height_cm: 12, site_name: site, ui_status_label: 'в лоте', ...owner },
    { id: `${prefix}-boards`, title: 'Учебные доски', category_name: 'Пиломатериалы', quantity: 1.25, unit: 'm3',
      length_cm: 300, width_cm: 15, height_cm: 4, site_name: site, ui_status_label: 'в заявке на вывоз', ...owner },
  ] };
}

export const loadMockWarehouse: WarehouseLoader = (context, signal) => new Promise((resolve, reject) => {
  const abort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
  const timer = setTimeout(() => {
    signal.removeEventListener('abort', abort);
    resolve(mockWarehouse(context));
  }, 350);
  if (signal.aborted) abort();
  else signal.addEventListener('abort', abort, { once: true });
});
