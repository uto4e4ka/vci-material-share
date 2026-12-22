import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Alert, Denied, Empty, Feedback } from '../components/market/Feedback';
import { OrganizationList } from '../components/market/OrganizationList';
import { danger, input, muted, page, panel, primary, row, secondary, stack, title } from '../components/market/styles';
import { useSitesContext, type OrganizationOption } from '../context/SitesContext';
import { useMutation, useQuery } from '../hooks/useApi';

interface Member { user_id: string; full_name: string; email: string; is_creator: boolean }
interface Organization extends OrganizationOption { members: Member[] }

export function OrganizationsPage() {
  const { me } = useAuth();
  const context = useSitesContext();
  const [picked, setPicked] = useState('');
  const [name, setName] = useState('');
  const [inn, setInn] = useState('');
  const [notice, setNotice] = useState('');
  const create = useMutation();
  const id = context.organizations.find(item => item.id === picked)?.id ?? context.organizationId ?? context.organizations[0]?.id;
  if (!me?.user) return <Denied />;
  return <div className={page}><div className={stack + ' lg:grid-cols-[minmax(320px,2fr)_3fr] lg:items-start'}>
    <div className="grid min-w-0 gap-5">
      <section className={panel}>
        <h2 className={title}>Мои организации</h2>
        <p className={muted + ' mt-2'}>Нажмите на название, чтобы посмотреть участников.</p>
        <OrganizationList selectedId={id} onSelect={setPicked} />
      </section>
      {!me.user.is_admin && <form className={panel + ' grid gap-3'} onSubmit={event => {
        event.preventDefault();
        if (!name.trim()) return;
        setNotice('');
        void create.send<Organization>('/organisations', { name: name.trim(), inn: inn.trim() || undefined }, org => {
          setName('');
          setInn('');
          setPicked(org.id);
          setNotice('Организация создана.');
          context.retryOrganizations();
        });
      }}>
        <h2 className={title}>Новая организация</h2>
        <label>Название<input className={input} required value={name} onChange={event => setName(event.target.value)} /></label>
        <label>ИНН (необязательно)<input className={input} inputMode="numeric" pattern="[0-9]{10}([0-9]{2})?"
          title="10 или 12 цифр" maxLength={12} value={inn} onChange={event => setInn(event.target.value)} /></label>
        <Alert message={create.error} />
        {notice && <p role="status" className="text-green-700">{notice}</p>}
        <button className={primary} disabled={create.busy || !name.trim()}>Создать организацию</button>
      </form>}
    </div>
    {id && <Members key={id} id={id} userId={me.user.id} />}
  </div></div>;
}

function Members({ id, userId }: { id: string; userId: string }) {
  const context = useSitesContext();
  const { me } = useAuth();
  const admin = me?.user?.is_admin === true;
  const path = '/organisations/' + encodeURIComponent(id);
  const result = useQuery<Organization>(path);
  const mutation = useMutation();
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const org = result.data;
  if (!org) return <section className={panel}><Feedback {...result} /></section>;
  const locked = mutation.busy || !!org.blocked_at;
  function refresh(message: string, leaving = false) {
    setNotice(message);
    if (!leaving) result.retry();
    else if (context.organizationId === id) context.selectOrganization(null);
    context.retryOrganizations();
  }
  return <section className={panel + ' grid gap-4'}>
    <div><h2 className={title + ' wrap-anywhere'}>{org.name}</h2><p className={muted}>Участники · {org.members.length}</p></div>
    {org.blocked_at && <Alert message="Организация заблокирована. Нельзя менять состав участников." />}
    {!admin && <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault();
      if (locked) return;
      setNotice('');
      void mutation.send(path + '/members', { email: email.trim() }, () => {
        setEmail('');
        refresh('Участник добавлен.');
      });
    }}>
      <label className="min-w-0 flex-1 basis-52">Email участника<input className={input} type="email" required
        value={email} onChange={event => setEmail(event.target.value)} /></label>
      <button className={primary} disabled={locked}>Добавить участника</button>
    </form>}
    <Alert message={mutation.error} />
    {notice && <p role="status" className="text-green-700">{notice}</p>}
    {!org.members.length && <Empty>Участников нет.</Empty>}
    {org.members.map(member => {
      const self = member.user_id === userId;
      return <article key={member.user_id} className={row + ' border-t border-gray-100 pt-4'}>
        <div className="wrap-anywhere"><strong>{member.full_name}{self && ' (вы)'}</strong>
          <p className={muted}>{member.email}</p>
          {member.is_creator && <p className="text-green-700">Создатель</p>}
        </div>
        {!admin && <div className="flex flex-wrap gap-2">
          {org.is_creator && !member.is_creator && <button className={secondary} disabled={locked} onClick={() => {
            if (!window.confirm('Передать права создателя участнику ' + member.full_name + '?')) return;
            setNotice('');
            void mutation.send(path + '/transfer-creator', { new_creator_user_id: member.user_id }, () => refresh('Права переданы.'));
          }}>Передать права создателя</button>}
          <button className={danger} disabled={locked || member.is_creator} onClick={() => {
            if (!window.confirm(self ? 'Выйти из организации?' : 'Удалить участника ' + member.full_name + '?')) return;
            setNotice('');
            void mutation.send(path + '/members/' + encodeURIComponent(member.user_id), undefined,
              () => refresh('Участник удалён.', self), 'DELETE');
          }}>{self ? 'Выйти' : 'Удалить'}</button>
        </div>}
        {!admin && member.is_creator && <p className="w-full text-xs text-gray-500">Перед выходом или удалением создателя нужно передать его права другому участнику.</p>}
      </article>;
    })}
  </section>;
}
