import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Pill } from '../components/home/ui';
import { Alert, Denied, Empty, Feedback } from '../components/market/Feedback';
import { danger, input, muted, page, panel, primary, row, secondary, stack, title } from '../components/market/styles';
import { SALE_STATUS_LABELS, type SaleStatus } from '../data/mockSales';
import { useList, useMutation, useQuery } from '../hooks/useApi';
import { dateTime } from '../market/format';
import type { Category } from '../market/purchases';

const tabs = { overview: 'Обзор', categories: 'Категории', requests: 'Заявки', complaints: 'Жалобы', users: 'Пользователи' };

export function AdminPage() {
  const { me } = useAuth();
  const tab = useParams()['*'] || 'overview';
  if (me?.user?.is_admin !== true) return <Denied reason="Требуются права администратора." />;
  return <div className={page}><div className={stack}>
    <nav className="flex flex-wrap gap-2" aria-label="Администрирование">
      {Object.entries(tabs).map(([key, label]) => <Link key={key} to={'/admin/' + key}
        aria-current={tab === key ? 'page' : undefined} className={tab === key ? primary : secondary}>{label}</Link>)}
    </nav>
    {tab === 'categories' ? <Categories /> : tab === 'requests' ? <Requests /> :
      tab === 'complaints' ? <Complaints /> : tab === 'users' ? <Users /> : <Overview />}
  </div></div>;
}

const metrics = {
  users_total: 'Пользователи', users_blocked: 'Заблокированные пользователи', organisations_total: 'Организации',
  requests_active: 'Активные заявки', requests_blocked: 'Заблокированные заявки', deals_total: 'Сделки',
  complaints_open: 'Открытые жалобы', categories_total: 'Категории',
};

function Overview() {
  const result = useQuery<Record<string, number>>('/admin/overview');
  if (!result.data) return <section className={panel}><Feedback {...result} /></section>;
  return <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {Object.entries(metrics).map(([key, label]) => <div key={key} className={panel}>
      <dt className={muted}>{label}</dt><dd className="mt-2 text-3xl font-bold">{result.data?.[key] ?? '—'}</dd>
    </div>)}
  </dl>;
}

const blank = { name: '', slug: '', parent: '' };
function Categories() {
  const result = useList<Category>('/categories');
  const mutation = useMutation();
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState(blank);
  const [notice, setNotice] = useState('');

  function reset() {
    setEditing(null);
    setDraft(blank);
    mutation.clearError();
  }
  function refresh() {
    reset();
    setNotice('Справочник обновлён.');
    result.retry();
  }
  const categories = result.data ?? [];
  const parents = new Set(categories.map(item => item.parent_id));
  const byId = new Map(categories.map(item => [item.id, item]));
  function canBeParent(item: Category) {
    const seen = new Set<number>();
    let current: Category | undefined = item;
    while (current) {
      if (current.id === editing || seen.has(current.id)) return false;
      seen.add(current.id);
      current = current.parent_id == null ? undefined : byId.get(current.parent_id);
    }
    return true;
  }
  return <div className="grid items-start gap-5 lg:grid-cols-[320px_1fr]">
    <form className={panel + ' grid gap-4 lg:sticky lg:top-4'} onSubmit={event => {
      event.preventDefault();
      setNotice('');
      void mutation.send('/admin/categories' + (editing == null ? '' : '/' + editing),
        { name: draft.name.trim(), slug: draft.slug.trim(), parent_id: draft.parent ? Number(draft.parent) : null },
        refresh, editing == null ? 'POST' : 'PATCH');
    }}>
      <h2 className={title}>{editing == null ? 'Новая категория' : 'Изменить категорию'}</h2>
      <label>Название<input required className={input} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
      <label>Код (slug)<input required className={input} value={draft.slug} onChange={event => setDraft({ ...draft, slug: event.target.value })} /></label>
      <label>Родительская категория<select disabled={!result.data} className={input} value={draft.parent} onChange={event => setDraft({ ...draft, parent: event.target.value })}>
        <option value="">Нет</option>
        {categories.filter(canBeParent).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <Alert message={mutation.error} />
      {notice && <p role="status" className="text-green-700">{notice}</p>}
      <button className={primary} disabled={mutation.busy || !draft.name.trim() || !draft.slug.trim()}>{editing == null ? 'Создать категорию' : 'Сохранить'}</button>
      {editing != null && <button type="button" className={secondary} onClick={reset}>Отмена</button>}
    </form>
    <section className={panel}>
      <h2 className={title}>Категории</h2>
      {!result.data ? <Feedback {...result} /> : !categories.length && <Empty>Категорий пока нет.</Empty>}
      {categories.map(item => <article key={item.id} className={row + ' mt-3 border-t border-gray-100 pt-3'}>
        <div className="wrap-anywhere"><strong>{item.name}</strong>
          <p className={muted}>{item.slug}{item.parent_id != null && ' · ' + byId.get(item.parent_id)?.name}</p></div>
        <div className="flex flex-wrap gap-2">
          <button className={secondary} disabled={mutation.busy} onClick={() => {
            mutation.clearError();
            setNotice('');
            setEditing(item.id);
            setDraft({ name: item.name, slug: item.slug, parent: String(item.parent_id ?? '') });
          }}>Изменить</button>
          <button className={danger} disabled={mutation.busy || parents.has(item.id)} onClick={() => {
            if (!window.confirm('Удалить категорию «' + item.name + '»?')) return;
            setNotice('');
            void mutation.send('/admin/categories/' + item.id, undefined, refresh, 'DELETE');
          }}>Удалить</button>
        </div>
        {parents.has(item.id) && <p className={muted}>Удаление недоступно, пока есть подкатегории.</p>}
      </article>)}
    </section>
  </div>;
}

interface RequestInfo {
  id: string; kind: string; status: SaleStatus; owner_name: string; comment?: string; created_at: string; blocked_reason?: string;
}
interface UserInfo {
  id: string; email: string; full_name: string; phone: string; is_admin: boolean; blocked_at?: string; blocked_reason?: string;
}
interface Complaint {
  id: string; reason: string; status: 'new' | 'in_review' | 'resolved' | 'rejected'; resolution?: string; created_at: string;
  target_request_id?: string; target_user_id?: string; target_org_id?: string; target_deal_id?: string;
}

function Moderation({ path, action, refresh }: {
  path: string; action: 'block' | 'unblock' | 'complaint'; refresh: () => void;
}) {
  const [reason, setReason] = useState('');
  const mutation = useMutation();
  const complaint = action === 'complaint';
  const needReason = action !== 'unblock';
  function submit(operation: 'block' | 'unblock' | 'resolve' | 'reject') {
    if (operation === 'block' && path.includes('/users/') &&
      !window.confirm('Заблокировать пользователя? Его активные сделки будут отменены. Разблокировка их не восстановит.')) return;
    void mutation.send(path + '/' + operation, complaint ? { resolution: reason.trim() } : { reason: reason.trim() || undefined }, refresh);
  }
  return <div className="grid gap-2">
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 basis-52">{complaint ? 'Комментарий к решению' : 'Причина' + (!needReason ? ' (необязательно)' : '')}
        <input className={input} value={reason} onChange={event => setReason(event.target.value)} />
      </label>
      {action === 'complaint' ? <>
        <button className={primary} disabled={mutation.busy || !reason.trim()} onClick={() => submit('resolve')}>Решить</button>
        <button className={danger} disabled={mutation.busy || !reason.trim()} onClick={() => submit('reject')}>Отклонить</button>
      </> : <button className={action === 'block' ? danger : secondary} disabled={mutation.busy || (needReason && !reason.trim())}
        onClick={() => submit(action)}>{action === 'block' ? 'Заблокировать' : 'Разблокировать'}</button>}
    </div>
    {needReason && !reason.trim() && <p className="text-xs text-gray-500">{complaint ? 'Добавьте комментарий, чтобы обработать жалобу.' : 'Укажите причину блокировки.'}</p>}
    <Alert message={mutation.error} />
  </div>;
}

function Requests() {
  const result = useList<RequestInfo>('/admin/requests');
  if (!result.data) return <section className={panel}><Feedback {...result} /></section>;
  if (!result.data.length) return <Empty>Заявок пока нет.</Empty>;
  return result.data.map(item => <article key={item.id} className={panel + ' grid gap-3'}>
    <div className={row}>
      <strong>{item.kind === 'buy' ? 'Закупка' : 'Продажа'} № {item.id.slice(0, 8)} · {item.owner_name}</strong>
      <Pill tone={item.status === 'blocked' ? 'red' : 'gray'}>{SALE_STATUS_LABELS[item.status]}</Pill>
    </div>
    <p className={muted}>{dateTime(item.created_at)} · {item.comment || 'Без комментария'}</p>
    {item.blocked_reason && <p>{item.blocked_reason}</p>}
    {item.status === 'active' || item.status === 'blocked'
      ? <Moderation path={'/admin/requests/' + item.id} action={item.status === 'blocked' ? 'unblock' : 'block'} refresh={result.retry} />
      : <div><button className={danger} disabled>Заблокировать</button><p className={muted}>Заявка уже закрыта.</p></div>}
  </article>);
}

function Users() {
  const { me } = useAuth();
  const result = useList<UserInfo>('/admin/users');
  if (!result.data) return <section className={panel}><Feedback {...result} /></section>;
  if (!result.data.length) return <Empty>Пользователи не найдены.</Empty>;
  return result.data.map(user => <article key={user.id} className={panel + ' grid gap-3'}>
    <div className={row}><strong>{user.full_name}</strong>
      <Pill tone={user.blocked_at ? 'red' : 'green'}>{user.blocked_at ? 'Заблокирован' : user.is_admin ? 'Администратор' : 'Активен'}</Pill></div>
    <p className={muted}>{user.email} · {user.phone}</p>
    {user.blocked_reason && <p>{user.blocked_reason}</p>}
    {user.id === me?.user?.id
      ? <div><button className={danger} disabled>Заблокировать</button><p className={muted}>Нельзя заблокировать самого себя.</p></div>
      : <Moderation path={'/admin/users/' + user.id} action={user.blocked_at ? 'unblock' : 'block'} refresh={result.retry} />}
  </article>);
}

function Complaints() {
  const result = useList<Complaint>('/admin/complaints');
  if (!result.data) return <section className={panel}><Feedback {...result} /></section>;
  if (!result.data.length) return <Empty>Жалоб пока нет.</Empty>;
  return result.data.map(item => <article key={item.id} className={panel + ' grid gap-3 wrap-anywhere'}>
    <div className={row}><strong>{item.reason}</strong>
      <Pill tone={item.status === 'new' || item.status === 'in_review' ? 'orange' : 'gray'}>{{ new: 'Новая', in_review: 'На рассмотрении', resolved: 'Решена', rejected: 'Отклонена' }[item.status]}</Pill></div>
    <p className={muted}>{dateTime(item.created_at)} · {item.target_request_id ? 'Заявка ' + item.target_request_id :
      item.target_user_id ? 'Пользователь ' + item.target_user_id : item.target_org_id ? 'Организация ' + item.target_org_id : 'Сделка ' + item.target_deal_id}</p>
    {item.status === 'new' || item.status === 'in_review' ? <Moderation path={'/admin/complaints/' + item.id} action="complaint" refresh={result.retry} /> : <p>{item.resolution}</p>}
  </article>);
}
