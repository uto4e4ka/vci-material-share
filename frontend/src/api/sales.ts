import {
  loadMockSales,
  type Sale,
  type SalesContext,
  type SalesLoader,
  type SalesQuery,
} from '../data/mockSales';

// Живой GET /requests?kind=sell — задача 9. Здесь допустим мок.
export const getSales: SalesLoader = (context, query, signal) => loadMockSales(context, query, signal);

export type { Sale, SalesContext, SalesLoader, SalesQuery };
