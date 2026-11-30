import {
  loadMockSales,
  type Sale,
  type SalesContext,
  type SalesLoader,
  type SalesQuery,
} from '../data/mockSales';
import {
  loadMockFreeWarehouseItems,
  mockCreateLot,
  type CreateLotSaver,
  type FreeItemsLoader,
} from '../data/mockLotCreate';
import type { CreateLotBody } from '../sales/lotDraft';

// Живой GET /requests?kind=sell — задача 9. Здесь допустим мок.
export const getSales: SalesLoader = (context, query, signal) => loadMockSales(context, query, signal);

// Свободные позиции для мастера. Живой список — контракт Склада; здесь мок.
export const getFreeWarehouseItems: FreeItemsLoader = (context, signal) =>
  loadMockFreeWarehouseItems(context, signal);

// Живой POST /requests — задача 10. Здесь допустим мок.
export const createLot: CreateLotSaver = (context, body, signal) => mockCreateLot(context, body, signal);

export type { Sale, SalesContext, SalesLoader, SalesQuery, CreateLotBody, CreateLotSaver, FreeItemsLoader };
