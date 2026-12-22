import { createContext, useContext } from 'react';

export interface OrganizationOption { id: string; name: string; inn?: string; is_creator?: boolean; members_count?: number; blocked_at?: string | null }

export interface SitesContextValue {
  organizationId: string | null;
  organizations: OrganizationOption[];
  organizationsLoading: boolean;
  organizationsError: boolean;
  selectOrganization: (id: string | null) => void;
  beforeContextChangeRef?: { current: (() => boolean) | null };
  retryOrganizations: () => void;
}

export const SitesContext = createContext<SitesContextValue | null>(null);

export function useSitesContext(): SitesContextValue {
  const context = useContext(SitesContext);
  if (!context) throw new Error('SitesContextProvider отсутствует');
  return context;
}
