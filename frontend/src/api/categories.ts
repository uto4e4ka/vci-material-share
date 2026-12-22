import { ApiError, apiFetch } from './client.ts';

export interface CategoryLeaf {
  id: number;
  name: string;
  parent_id: number | null;
  slug: string;
}

function categoryId(value: unknown): number {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 0) {
    throw new Error('Некорректный ответ категорий');
  }
  return id;
}

export function categoryLeaves(value: unknown): CategoryLeaf[] {
  if (!Array.isArray(value)) throw new Error('Некорректный ответ категорий');
  return value.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('Некорректный ответ категорий');
    const row = item as Record<string, unknown>;
    if (typeof row.name !== 'string' || !row.name.trim() || typeof row.slug !== 'string') {
      throw new Error('Некорректный ответ категорий');
    }
    return { id: categoryId(row.id), name: row.name, parent_id: row.parent_id == null ? null : categoryId(row.parent_id), slug: row.slug };
  });
}

export function getCategoryLeaves(signal: AbortSignal, organizationId: string | null = null): Promise<CategoryLeaf[]> {
  const headers = organizationId ? { 'X-Organization-Id': organizationId } : undefined;
  return apiFetch<unknown>('/categories/leaves', { signal, headers }).then(categoryLeaves);
}

// На серверах без общего справочника доступен отдельный метод для листьев.
// Гостю в этом случае показываем категории публичной выдачи карты.
export async function loadCategories(path: string, signal: AbortSignal, organizationId: string | null, guest = false) {
  const headers = organizationId ? { 'X-Organization-Id': organizationId } : undefined;
  try {
    return await apiFetch<unknown>(path, { signal, headers });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (guest && [401, 403, 404].includes(error.status)) return [];
    if (error.status === 404) return getCategoryLeaves(signal, organizationId);
    throw error;
  }
}

export function loadGuestCategories(path: string, signal: AbortSignal) {
  return loadCategories(path, signal, null, true);
}
