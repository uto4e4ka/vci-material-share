import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { MOCK_ORGANIZATIONS } from '../data/mockSites';
import { setOrganizationId as setActiveOrganizationId } from './organization';
import { SitesContext } from './SitesContext';

// Только каркас на моках: серверные организации и заголовок контекста — задача 41.
export function SitesContextProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  return <SessionContext key={me?.user?.id ?? 'guest'}>{children}</SessionContext>;
}

function SessionContext({ children }: { children: ReactNode }) {
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const selectOrganization = useCallback((id: string | null) => {
    if (id !== null && !MOCK_ORGANIZATIONS.some((item) => item.id === id)) return;
    setOrganizationId(id);
    setActiveOrganizationId(id);
  }, []);
  return <SitesContext.Provider value={{
    organizationId,
    organizations: MOCK_ORGANIZATIONS,
    selectOrganization,
  }}>{children}</SitesContext.Provider>;
}
