import { useSyncExternalStore } from 'react';

// Активный контекст: null — личный, строка — id организации.
// Личный контекст не пишет X-Organization-Id. Значение живёт только в памяти вкладки.
let organizationId: string | null = null;
const listeners = new Set<() => void>();

export function getOrganizationId(): string | null {
  return organizationId;
}

export function setOrganizationId(next: string | null): void {
  const value = next && next.trim() ? next.trim() : null;
  if (value === organizationId) return;
  organizationId = value;
  listeners.forEach((listener) => listener());
}

export function subscribeOrganization(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOrganizationId(): string | null {
  return useSyncExternalStore(subscribeOrganization, getOrganizationId, () => null);
}
