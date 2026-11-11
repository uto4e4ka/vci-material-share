import { useAuth } from '../auth/AuthContext';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';

export function ContextSwitcher({ className }: { className?: string }) {
  const { me } = useAuth();
  const { organizationId, organizations, selectOrganization } = useSitesContext();
  if (menuRoleFromAuth(me?.user?.role) !== 'user') return null;

  return (
    <select
      className={className}
      aria-label="Контекст"
      value={organizationId ?? 'personal'}
      onChange={(event) => selectOrganization(event.target.value === 'personal' ? null : event.target.value)}
    >
      <option value="personal">Личный</option>
      {organizations.map((organization) => (
        <option key={organization.id} value={organization.id}>
          {organization.name}
        </option>
      ))}
    </select>
  );
}
