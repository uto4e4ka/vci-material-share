import { useAuth } from '../auth/AuthContext';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';

export function ContextSwitcher({ className }: { className?: string }) {
  const { me } = useAuth();
  const context = useSitesContext();
  if (menuRoleFromAuth(me?.user) !== 'user') return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className={className}
        aria-label="Контекст"
        value={context.organizationId ?? 'personal'}
        onChange={(event) => context.selectOrganization(event.target.value === 'personal' ? null : event.target.value)}
      >
        <option value="personal">Личный</option>
        {context.organizations.map((organization) => (
          <option key={organization.id} value={organization.id} disabled={!!organization.blocked_at}>{organization.name}{organization.blocked_at && ' (заблокирована)'}</option>
        ))}
      </select>
      {context.organizationsLoading && <span role="status" className="text-xs text-gray-500">Загрузка организаций…</span>}
      {context.organizationsError && (
        <button
          type="button"
          className="min-h-11 text-xs text-gray-500 underline"
          title="Не удалось загрузить организации. Личный контекст доступен."
          onClick={context.retryOrganizations}
        >Повторить загрузку организаций</button>
      )}
    </div>
  );
}
