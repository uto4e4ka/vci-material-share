import { UNIT_LABELS, type WarehouseUnit } from '../data/mockWarehouse.ts';

export function money(value: number) {
  return Number.isFinite(Number(value)) ? Number(value).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽' : '—';
}

export function quantity(value: number, unit: WarehouseUnit) {
  return Number(value).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ' + UNIT_LABELS[unit];
}

export function dateTime(value?: string | null) {
  if (!value || Number.isNaN(Date.parse(value))) return '—';
  return new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
}

export function positiveAmount(raw: string) {
  const clean = raw.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(clean) && Number(clean) < 100_000_000 && Number(clean) > 0 ? Number(clean) : null;
}
