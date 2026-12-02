import {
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

export { getSales, salesForContext } from './salesList.ts';

// Свободные позиции для мастера. Живой список — контракт Склада; здесь мок.
export const getFreeWarehouseItems: FreeItemsLoader = (context, signal) =>
  loadMockFreeWarehouseItems(context, signal);

// Живой POST /requests — задача 10. Здесь допустим мок.
export const createLot: CreateLotSaver = (context, body, signal) => mockCreateLot(context, body, signal);

export type { Sale, SalesContext, SalesLoader, SalesQuery, CreateLotBody, CreateLotSaver, FreeItemsLoader };
