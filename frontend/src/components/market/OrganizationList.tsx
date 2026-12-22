import { useAuth } from '../../auth/AuthContext';
import { useSitesContext } from '../../context/SitesContext';
import { Empty, Feedback } from './Feedback';
import { link, row, secondary } from './styles';

export function OrganizationList({ selectedId, onSelect }: { selectedId?: string; onSelect?: (id: string) => void }) {
  const { me } = useAuth();
  const context = useSitesContext();
  if (context.organizationsLoading || context.organizationsError) return <Feedback
    error={context.organizationsError ? 'Не удалось загрузить организации' : undefined} retry={context.retryOrganizations} />;
  if (!context.organizations.length) return <Empty>Вы пока не состоите в организациях.</Empty>;
  return <div className="divide-y divide-gray-100">
    {context.organizations.map(org => <div key={org.id} className={row + ' py-3'}>
      <div className="min-w-0 wrap-anywhere">
        {onSelect ? <button className={link + ' min-h-11 text-left aria-pressed:underline'} aria-pressed={selectedId === org.id}
          onClick={() => onSelect(org.id)}>{org.name}</button> : <strong>{org.name}</strong>}
        <div className="text-xs text-gray-500">
          {[org.is_creator && 'Создатель', org.inn && 'ИНН ' + org.inn, org.members_count != null && 'Участников ' + org.members_count, org.blocked_at && 'Заблокирована'].filter(Boolean).join(' · ')}
        </div>
      </div>
      {!me?.user?.is_admin && (context.organizationId === org.id
        ? <button className={secondary} onClick={() => context.selectOrganization(null)}>Вернуться в личный</button>
        : <button className={secondary} disabled={!!org.blocked_at} onClick={() => context.selectOrganization(org.id)}>Перейти в контекст</button>)}
    </div>)}
  </div>;
}
