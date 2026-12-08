import { ApiError } from '../api/client.ts';
import { UNPUBLISH_LOCKED_HINT, type Sale } from '../data/mockSales.ts';

export function lotCancellationAction(
  canManage: boolean,
  sale: Pick<Sale, 'status' | 'sale_type' | 'has_active_deals'>,
): 'hidden' | 'locked' | 'available' {
  if (!canManage || sale.status !== 'active' || sale.sale_type !== 'lot') return 'hidden';
  return sale.has_active_deals === true ? 'locked' : 'available';
}

export function lotCancellationFailure(error: unknown):
  | { kind: 'login' }
  | { kind: 'alert'; message: string } {
  switch (error instanceof ApiError ? error.status : undefined) {
    case 401:
      return { kind: 'login' };
    case 403:
      return { kind: 'alert', message: 'Нет доступа' };
    case 409:
      return { kind: 'alert', message: UNPUBLISH_LOCKED_HINT };
    default:
      return { kind: 'alert', message: 'Не удалось снять лот с публикации. Повторите попытку.' };
  }
}
