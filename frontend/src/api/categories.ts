import { apiFetch } from './client.ts';

export interface CategoryLeaf {
  id: number;
  name: string;
  parent_id: number | null;
  slug: string;
}

export function categoryLeaves(value: unknown): CategoryLeaf[] {
  if (!Array.isArray(value)) throw new Error('Некорректный ответ категорий');
  return value.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('Некорректный ответ категорий');
    const row = item as Record<string, unknown>;
    const parent = row.parent_id;
    if (
      typeof row.id !== 'number' || !Number.isInteger(row.id)
      || typeof row.name !== 'string' || !row.name.trim()
      || typeof row.slug !== 'string'
      || (parent !== null && (typeof parent !== 'number' || !Number.isInteger(parent)))
    ) {
      throw new Error('Некорректный ответ категорий');
    }
    return { id: row.id, name: row.name, parent_id: parent, slug: row.slug };
  });
}

// Заголовок организации на выдачу листьев не влияет.
export function getCategoryLeaves(signal: AbortSignal): Promise<CategoryLeaf[]> {
  return apiFetch<unknown>('/categories/leaves', { signal }).then(categoryLeaves);
}
