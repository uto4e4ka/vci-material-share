import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getSites, positionsCount } from '../api/sites';
import type { Site, SitesContext } from '../api/sites';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';

type Filter = 'all' | 'active' | 'inactive';
type Result = { status: 'loading' } | { status: 'ready'; items: Site[] }
  | { status: 'error' | 'forbidden' | 'unauthorized' };

const createClass = 'inline-flex min-h-11 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700';

export function SitesPage({ loadSites = getSites }: { loadSites?: typeof getSites } = {}) {
  const location = useLocation();
  const { status, me } = useAuth();
  const { organizationId } = useSitesContext();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (status === 'anonymous') {
      saveReturnPath('/sites');
      redirectToKeycloak('login');
    }
  }, [status]);
  if (status === 'loading' || status === 'anonymous') return <p role="status" className="p-6">Переход ко входу…</p>;
  const blockedUser = me?.user as { blocked_at?: string | null; blocked_reason?: string | null } | null;
  if (blockedUser?.blocked_at) return <div role="alert" className="p-6"><h2 className="text-xl font-semibold">Доступ заблокирован</h2><p className="mt-2">{blockedUser.blocked_reason || 'Доступ к платформе ограничен'}</p></div>;
  if (!me?.user || menuRoleFromAuth(me.user.role) !== 'user') {
    return <p role="alert" className="p-6 text-gray-900">Нет доступа</p>;
  }
  // Смена пользователя/контекста немедленно убирает предыдущую таблицу.
  // Поздний ответ старого запроса не может попасть в новый экземпляр.
  return <>
    {location.state?.message === 'Площадка создана' && <div role="status" className="fixed right-4 top-20 z-50 rounded-xl bg-green-700 px-5 py-3 text-white shadow-lg">Площадка создана</div>}
    <SitesList
    key={`${me.user.id}:${organizationId ?? 'personal'}:${attempt}`}
    context={{ userId: me.user.id, organizationId }}
    loadSites={loadSites}
    retry={() => setAttempt((value) => value + 1)}
  /></>;
}

function SitesList({ context, retry, loadSites }: { context: SitesContext; retry: () => void; loadSites: typeof getSites }) {
  const navigate = useNavigate();
  const [result, setResult] = useState<Result>({ status: 'loading' });
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const { userId, organizationId } = context;

  useEffect(() => {
    const controller = new AbortController();
    void loadSites({ userId, organizationId }, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setResult({ status: 'ready', items });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          setResult({ status: 'unauthorized' });
          saveReturnPath('/sites');
          redirectToKeycloak('login');
        } else {
          setResult({ status: error instanceof ApiError && error.status === 403 ? 'forbidden' : 'error' });
        }
      });
    return () => controller.abort();
  }, [userId, organizationId, loadSites]);

  const items = result.status === 'ready' ? result.items : [];
  const visible = items.filter((site) =>
    (filter === 'all' || site.is_active === (filter === 'active'))
    && (!query.trim() || `${site.name} ${site.address_text}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))));


  if (result.status === 'forbidden') return <p role="alert" className="p-6">Нет доступа</p>;
  if (result.status === 'unauthorized') return <p role="status" className="p-6">Переход ко входу…</p>;

  const resetFilters = () => { setFilter('all'); setQuery(''); };

  return (
    <section className="min-h-full bg-[#F2F2F7] p-4 md:p-6" aria-label="Мои площадки">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-bold text-gray-900">Мои площадки</h2>
        <Link to="/sites/new" className={createClass}>Создать</Link>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-gray-200/70 p-1" role="group" aria-label="Статус площадок">
          {([{ value: 'all', label: 'Все' }, { value: 'active', label: 'Активные' }, { value: 'inactive', label: 'Неактивные' }] as const).map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={filter === tab.value}
              disabled={result.status !== 'ready'}
              className={`min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-50 ${filter === tab.value ? 'bg-white text-green-700 shadow-sm' : 'text-gray-600 hover:bg-white/60'}`}
              onClick={() => setFilter(tab.value)}
            >{tab.label}</button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Поиск по названию или адресу"
          placeholder="Поиск по названию или адресу"
          value={query}
          disabled={result.status !== 'ready'}
          className="min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-green-600 sm:max-w-sm"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {result.status === 'error' ? (
        <div role="alert" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <p className="font-semibold text-gray-900">Не удалось загрузить площадки</p>
          <button type="button" onClick={retry} className="mt-3 min-h-11 rounded-xl border border-gray-200 px-4 text-sm font-semibold">Повторить</button>
        </div>
      ) : result.status === 'ready' && items.length === 0 ? (
        <div role="status" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <p className="font-semibold text-gray-900">У вас пока нет площадок</p>
          <p className="mt-2 text-sm text-gray-500">Площадка — место, где хранятся ваши материалы. Добавьте её, чтобы создать позицию на складе.</p>
          <Link to="/sites/new" className={`${createClass} mt-4`}>Создать площадку</Link>
        </div>
      ) : result.status === 'ready' && visible.length === 0 ? (
        <div role="status" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <p className="text-gray-900">{query.trim() ? 'Нет площадок с такими параметрами' : 'Нет площадок с таким статусом'}</p>
          <button type="button" onClick={resetFilters} className="mt-3 min-h-11 rounded-xl border border-gray-200 px-4 text-sm font-semibold">Сбросить фильтр</button>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-gray-200 bg-white" aria-busy={result.status === 'loading'}>
          {result.status === 'loading' && <p role="status" className="sr-only">Загрузка площадок…</p>}
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Площадки активного контекста</caption>
            <thead className="border-b border-gray-200 text-gray-500">
              <tr><th scope="col" className="p-4">Название</th><th scope="col" className="p-4">Адрес</th><th scope="col" className="p-4">Число позиций</th><th scope="col" className="p-4">Статус</th></tr>
            </thead>
            <tbody>
              {result.status === 'loading' ? Array.from({ length: 4 }, (_, row) => (
                <tr key={row} aria-hidden="true">{Array.from({ length: 4 }, (_, column) => <td key={column} className="p-4"><span className="block h-5 animate-pulse rounded bg-gray-100 motion-reduce:animate-none" /></td>)}</tr>
              )) : visible.map((site) => (
                <tr
                  key={site.id}
                  onClick={() => navigate(`/sites/${encodeURIComponent(site.id)}`)}
                  className="cursor-pointer border-b border-gray-100 hover:bg-green-50/50 last:border-0 focus-within:bg-green-50/50"
                >
                  <th scope="row" className="p-4 font-semibold text-gray-900">
                    <Link className="inline-flex min-h-11 items-center rounded focus-visible:outline-2 focus-visible:outline-green-600" to={`/sites/${encodeURIComponent(site.id)}`} onClick={(event) => event.stopPropagation()}>{site.name}</Link>
                  </th>
                  <td className="min-w-44 p-4 text-gray-600">{site.address_text}</td>
                  <td className="p-4 text-gray-600">{positionsCount(site)}</td>
                  <td className="p-4"><span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${site.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{site.is_active ? 'Активна' : 'Неактивна'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
