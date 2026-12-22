import type { WarehouseUnit } from '../data/mockWarehouse.ts';
import type { Method } from './offers.ts';

export const dealStatuses = {
  proposed: 'Предложение', requested: 'Ждёт продавца', confirmed: 'Подтверждена',
  completed: 'Завершена', rejected: 'Отклонена', cancelled: 'Отменена',
};
export const roles = { seller: 'Продавец', buyer: 'Покупатель', admin: 'Администратор' };
export const actionLabels = {
  accept: 'Принять предложение', confirm: 'Подтвердить сделку', reject: 'Отклонить',
  complete: 'Подтвердить получение', cancel: 'Отменить сделку',
};
export type Action = keyof typeof actionLabels;
export function dealActions(available: string[] = []) {
  return [...new Set(available)].filter((name): name is Action => Object.hasOwn(actionLabels, name));
}
export const vehicles: Record<string, string> = {
  car: 'Легковой автомобиль', van: 'Фургон', truck_1_5t: 'Грузовик 1,5 т', truck_5t: 'Грузовик 5 т',
  truck_10t: 'Грузовик 10 т', truck_20t: 'Грузовик 20 т', special: 'Спецтранспорт',
};
export interface Review { id: string; side: 'buyer' | 'seller'; rating: number; comment?: string; created_at: string }
export interface Deal {
  id: string; status: keyof typeof dealStatuses; my_role: keyof typeof roles;
  item_title: string; category_name: string; unit: WarehouseUnit; quantity: number;
  price_per_unit: number; total_price: number; total_weight_kg: number; recommended_vehicle: string;
  pickup_method: Method; site_name: string; site_address: string;
  buyer_name: string; seller_name: string;
  created_at: string; confirmed_at?: string; completed_at?: string; cancelled_at?: string;
  available_actions: string[]; reviews?: Review[];
}

export function hasReview(deal: Pick<Deal, 'reviews' | 'my_role'>) {
  return deal.reviews?.some(review => review.side === deal.my_role) ?? false;
}
