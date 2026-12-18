import { ApiError } from '../api/client.ts';
import { unpublishLockedHint, type Sale, type SaleType } from '../data/mockSales.ts';

export function lotCancellationAction(
  canManage: boolean,
  sale: Pick<Sale, 'status' | 'sale_type' | 'has_active_deals'>,
): 'hidden' | 'locked' | 'available' {
  if (!canManage || sale.status !== 'active') return 'hidden';
  return sale.has_active_deals === true ? 'locked' : 'available';
}

export function lotCancellationFailure(error: unknown, saleType: SaleType = 'lot'):
  | { kind: 'login' }
  | { kind: 'alert'; message: string } {
  switch (error instanceof ApiError ? error.status : undefined) {
    case 401:
      return { kind: 'login' };
    case 403:
      return { kind: 'alert', message: 'Нет доступа' };
    case 409:
      return { kind: 'alert', message: unpublishLockedHint(saleType) };
    default:
      return {
        kind: 'alert',
        message: saleType === 'removal'
          ? 'Не удалось снять заявку с публикации. Повторите попытку.'
          : 'Не удалось снять лот с публикации. Повторите попытку.',
      };
  }
}
