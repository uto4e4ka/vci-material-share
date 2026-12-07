import { apiFetch } from './client.ts';

export type SaleCanceller = (
  id: string,
  organizationId: string | null,
  signal: AbortSignal,
) => Promise<void>;

export const cancelLot: SaleCanceller = async (id, organizationId, signal) => {
  await apiFetch<unknown>(`/requests/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    signal,
    headers: organizationId ? { 'X-Organization-Id': organizationId } : undefined,
  });
};
