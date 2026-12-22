import type { WarehouseUnit } from '../data/mockWarehouse.ts';
import { positiveAmount } from './format.ts';

export interface Point { lat: number; lon: number }
export const defaultCenter: Point = { lat: 55.751244, lon: 37.618423 };
export interface Offer extends Point {
  request_item_id: string;
  title: string;
  description?: string;
  photo_url?: string;
  category_id: number;
  category_name: string;
  sale_type: 'lot' | 'removal';
  deadline_at?: string;
  site_name: string;
  address_text: string;
  owner_name: string;
  distance_km: number | null;
  price_per_unit: number;
  unit: WarehouseUnit;
  free_quantity: number;
  min_quantity: number;
  pickup_available: boolean;
  delivery_available: boolean;
  is_own: boolean;
}

export const methods = {
  self_pickup: 'Самовывоз',
  seller_delivery: 'Доставка продавца',
  platform_logistics: 'Логистика платформы',
};
export type Method = keyof typeof methods;
export function pickupMethods(offer: Pick<Offer, 'pickup_available' | 'delivery_available'>) {
  const choices: Method[] = [];
  if (offer.pickup_available) choices.push('self_pickup', 'platform_logistics');
  if (offer.delivery_available) choices.push('seller_delivery');
  return choices;
}

export function orderRestriction(offer: Offer) {
  if (offer.is_own) return 'Нельзя купить собственный материал.';
  if (offer.free_quantity <= 0 || Number(offer.free_quantity) < Number(offer.min_quantity)) return 'Остаток меньше минимальной партии.';
  if (!pickupMethods(offer).length) return 'Нет доступных способов получения.';
  return '';
}

export function orderAmount(raw: string, offer: Pick<Offer, 'min_quantity' | 'free_quantity'>) {
  const n = positiveAmount(raw);
  return n && n >= offer.min_quantity && n <= offer.free_quantity ? n : null;
}

export const sorts = { distance: 'По расстоянию', price_asc: 'Сначала дешевле', price_desc: 'Сначала дороже' };
export interface Filters {
  center: Point;
  radius: number;
  q: string;
  category: string;
  saleType: 'all' | 'lot' | 'removal';
  sort: keyof typeof sorts;
}
export const initialFilters: Filters = { center: defaultCenter, radius: 20, q: '', category: '', saleType: 'all', sort: 'distance' };

export function validRadius(n: number) {
  return Number.isInteger(n) && n >= 1 && n <= 100;
}

export function validPoint(point: Point) {
  return Number.isFinite(point.lat) && Number.isFinite(point.lon) && Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180;
}

export function offerPath({ center, radius, category, saleType, sort, q }: Filters) {
  if (!validPoint(center) || !validRadius(radius)) throw new RangeError('Проверьте точку и радиус поиска');
  const params = new URLSearchParams({
    lat: String(center.lat), lon: String(center.lon), radius_km: String(radius), sale_type: saleType, sort,
  });
  if (category) params.set('category_id', category);
  if (q.trim()) params.set('q', q.trim());
  return '/offers?' + params;
}
