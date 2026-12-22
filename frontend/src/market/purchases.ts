import type { CategoryLeaf } from '../api/categories.ts';
import { UNIT_LABELS, type WarehouseUnit } from '../data/mockWarehouse.ts';
import { positiveAmount } from './format.ts';
import { validPoint, validRadius, type Point } from './offers.ts';

export type Category = CategoryLeaf & { is_leaf?: boolean };
export function leaves(categories: Category[]) {
  const parents = new Set(categories.map(c => c.parent_id));
  return categories.filter(c => !parents.has(c.id) && c.is_leaf !== false);
}

export interface DraftItem { category: string; quantity: string; unit: WarehouseUnit }
export interface PurchaseDraft {
  point: Point | null; radius: number; deadline: string; date: string; time: string; comment: string;
  items: DraftItem[];
}

export function localDate(now: Date) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// Сохраняем календарный день из datetime-local, включая сроки сразу после полуночи.
function deadlineWithOffset(end: Date) {
  const offset = -end.getTimezoneOffset();
  const pad = (n: number) => String(n).padStart(2, '0');
  return localDate(end) + 'T' + pad(end.getHours()) + ':' + pad(end.getMinutes()) +
    ':00' + (offset < 0 ? '-' : '+') + pad(Math.floor(Math.abs(offset) / 60)) + ':' + pad(Math.abs(offset) % 60);
}

export function buildPurchase(draft: PurchaseDraft, categories: Category[], now = new Date()) {
  const { point, radius, deadline, date, time, comment, items } = draft;
  if (!point || !validPoint(point)) return { error: 'Укажите точку получения на карте.' };
  if (!validRadius(radius)) return { error: 'Радиус должен быть целым числом от 1 до 100 км.' };
  const end = new Date(deadline);
  if (!(end > now)) return { error: 'Срок актуальности должен быть в будущем.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || date < localDate(now) || date > localDate(end) || localDate(new Date(date + 'T12:00')) !== date)
    return { error: 'Выберите дату от сегодняшнего дня до окончания закупки.' };
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: 'Проверьте время получения.' };
  if (!items.length) return { error: 'Добавьте хотя бы одну позицию.' };
  const available = new Set(leaves(categories).map(c => String(c.id)));
  const seen = new Set<string>();
  const lines = [];
  for (const [index, item] of items.entries()) {
    if (!available.has(item.category)) return { error: 'Выберите конечную категорию для позиции № ' + (index + 1) + '.' };
    if (seen.has(item.category)) return { error: 'Категории в закупке не должны повторяться.' };
    seen.add(item.category);
    const quantity = positiveAmount(item.quantity);
    if (!quantity) return { error: 'Количество в позиции № ' + (index + 1) + ' должно быть больше нуля. Допустимо до 8 цифр до запятой и 2 после.' };
    if (!Object.hasOwn(UNIT_LABELS, item.unit)) return { error: 'Выберите единицу измерения.' };
    lines.push({ category_id: Number(item.category), quantity, unit: item.unit });
  }
  return { body: {
    location: point, radius_km: radius, deadline_at: deadlineWithOffset(end), desired_date: date,
    desired_time: time || undefined, comment: comment.trim() || undefined, items: lines,
  } };
}
