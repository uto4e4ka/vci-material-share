import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { initials } from '../auth/userName';
import { Alert, Denied } from '../components/market/Feedback';
import { danger, input, link, muted, page, panel, primary, row, stack, title } from '../components/market/styles';
import { useSitesContext } from '../context/SitesContext';
import { useMutation } from '../hooks/useApi';

export function ProfilePage() {
  const { me, refresh, logout } = useAuth();
  const user = me?.user;
  const { organizations, organizationId } = useSitesContext();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.full_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const mutation = useMutation();
  if (!user) return <Denied />;
  const valid = name.trim() && /^\+?[0-9\s().-]{7,20}$/.test(phone.trim()) && phone.replace(/\D/g, '').length >= 7;
  const current = organizations.find(org => org.id === organizationId);
  return <div className={page}><div className={stack + ' max-w-3xl'}>
    <section className={panel + ' grid gap-5'}>
      <div className="flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-green-50 text-lg font-bold text-green-700">{initials(user.full_name)}</span>
        <div className="min-w-0 wrap-anywhere"><h2 className={title}>{user.full_name}</h2><p className={muted}>{user.email}</p></div>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div><dt className={muted}>Статус аккаунта</dt><dd>{user.blocked_at ? 'Заблокирован' : 'Активен'}</dd></div>
        <div><dt className={muted}>Текущий контекст</dt><dd>{current?.name ?? 'Личный'}</dd></div>
      </dl>
      {user.blocked_at && <Alert message={user.blocked_reason || 'Доступ к платформе ограничен.'} />}
      <div className={row}>
        {!user.blocked_at && <Link className={link} to="/organizations">Мои организации →</Link>}
        <button className={danger} onClick={() => void logout().then(() => navigate('/welcome', { replace: true }))}>Выйти</button>
      </div>
    </section>
    <form className={panel + ' grid gap-4'} onSubmit={event => {
      event.preventDefault();
      if (!valid || user.blocked_at) return;
      setNotice('');
      void mutation.send('/auth/me', { full_name: name.trim(), phone: phone.trim() }, () => {
        setRefreshing(true);
        void refresh().then(status => {
          if (status === 'authenticated') setNotice('Профиль сохранён.');
        }).finally(() => setRefreshing(false));
      }, 'PATCH');
    }}>
      <h2 className={title}>Личные данные</h2>
      <label>ФИО<input autoComplete="name" className={input} required value={name}
        onChange={event => { setNotice(''); setName(event.target.value); }} /></label>
      <label>Телефон<input type="tel" autoComplete="tel" required maxLength={20} className={input} value={phone}
        onChange={event => { setNotice(''); setPhone(event.target.value); }} /></label>
      {!valid && <p className={muted}>Укажите ФИО и телефон от 7 цифр. Можно использовать пробелы, скобки, дефис и плюс в начале.</p>}
      <Alert message={mutation.error} />
      {notice && <p role="status" className="text-green-700">{notice}</p>}
      <button className={primary + ' justify-self-start'} disabled={!valid || !!user.blocked_at || mutation.busy || refreshing}>Сохранить</button>
    </form>
  </div></div>;
}
