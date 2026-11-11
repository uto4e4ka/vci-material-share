import { createContext, useContext } from 'react';

interface SitesContextSelection {
  organizationId: string | null;
  organizations: readonly { id: string; name: string }[];
  selectOrganization: (id: string | null) => void;
}

export const SitesContext = createContext<SitesContextSelection | null>(null);

export function useSitesContext() {
  const value = useContext(SitesContext);
  if (!value) throw new Error('SitesContextProvider отсутствует');
  return value;
}
