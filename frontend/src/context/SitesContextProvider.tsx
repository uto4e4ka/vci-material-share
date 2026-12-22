import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useApiFailure } from '../hooks/useApi';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { SitesContext } from './SitesContext';
import type { OrganizationOption } from './SitesContext';

type OrganizationsState =
  | { status: 'loading'; items: OrganizationOption[] }
  | { status: 'ready'; items: OrganizationOption[] }
  | { status: 'error'; items: OrganizationOption[] };

// Контракт docs/api/home-dashboard.openapi.yaml: GET /organisations/my → {items}.
// Это серверный источник вариантов, а не организации из mockDashboard.
export function SitesContextProvider({ children }: { children: ReactNode }) {
  const { status, me } = useAuth();
  const enabled = status === 'authenticated' && !!me?.user && !me.user.blocked_at;
  return (
    <SessionContext key={enabled ? me?.user?.id : 'anonymous'} enabled={enabled}>
      {children}
    </SessionContext>
  );
}

function SessionContext({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const failure = useApiFailure();
  const beforeContextChangeRef = useRef<(() => boolean) | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<OrganizationsState>({ status: enabled ? 'loading' : 'ready', items: [] });

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void apiFetch<{ items: OrganizationOption[] }>('/organisations/my?limit=50', { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        if (!response || !Array.isArray(response.items)
          || response.items.some((item) => !item || typeof item.id !== 'string' || !item.id || typeof item.name !== 'string')) {
          throw new Error('Некорректный ответ организаций');
        }
        setSelected(id => response.items.some(item => item.id === id && !item.blocked_at) ? id : null);
        setState({ status: 'ready', items: response.items });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        failure(error);
        setState(prev => ({ status: 'error', items: prev.items }));
      });
    return () => controller.abort();
  }, [enabled, revision, failure]);

  // Никогда не используем произвольный id, отсутствующий в серверном списке.
  const organizationId = state.items.some((item) => item.id === selected) ? selected : null;

  return (
    <SitesContext.Provider value={{
      organizationId,
      beforeContextChangeRef,
      organizations: state.items,
      organizationsLoading: state.status === 'loading',
      organizationsError: state.status === 'error',
      selectOrganization: (id) => {
        if (id === organizationId) return;
        if (beforeContextChangeRef.current && !beforeContextChangeRef.current()) return;
        if (id === null || state.items.some((item) => item.id === id && !item.blocked_at)) setSelected(id);
      },
      retryOrganizations: () => {
        setState(prev => ({ status: 'loading', items: prev.items }));
        setRevision((value) => value + 1);
      },
    }}>
      {children}
    </SitesContext.Provider>
  );
}
