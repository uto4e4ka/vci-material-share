import { apiFetch } from './client.ts';

export interface CategoryLeaf {
  id: number;
  name: string;
  parent_id: number | null;
  slug: string;
}

function parseCategoryId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return value;
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  return null;
}

export function categoryLeaves(value: unknown): CategoryLeaf[] {
  if (!Array.isArray(value)) throw new Error('Некорректный ответ категорий');
  return value.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('Некорректный ответ категорий');
    const row = item as Record<string, unknown>;
    const id = parseCategoryId(row.id);
    const parent = row.parent_id == null ? null : parseCategoryId(row.parent_id);
    if (
      id === null
      || typeof row.name !== 'string' || !row.name.trim()
      || typeof row.slug !== 'string'
      || (row.parent_id != null && parent === null)
    ) {
      throw new Error('Некорректный ответ категорий');
    }
    return { id, name: row.name, parent_id: parent, slug: row.slug };
  });
}

// Заголовок организации на выдачу листьев не влияет, но при наличии передаём контекст.
export function getCategoryLeaves(signal: AbortSignal, organizationId: string | null = null): Promise<CategoryLeaf[]> {
  const headers: HeadersInit = organizationId ? { 'X-Organization-Id': organizationId } : {};
  return apiFetch<unknown>('/categories/leaves', { signal, headers }).then(categoryLeaves);
}
