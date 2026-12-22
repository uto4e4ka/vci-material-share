import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { DealStatus } from '../components/market/DealStatus';
import { Alert, Empty, Feedback } from '../components/market/Feedback';
import { danger, input, link, muted, page, panel, primary, row, stack, title } from '../components/market/styles';
import { useSitesContext } from '../context/SitesContext';
import { UNIT_LABELS } from '../data/mockWarehouse';
import { useContextGuard, useMutation, useQuery } from '../hooks/useApi';
import { actionLabels, dealActions, hasReview, roles, vehicles, type Deal } from '../market/deals';
import { dateTime, money, quantity } from '../market/format';
import { methods } from '../market/offers';

const back = '/purchases?tab=deals';

export function DealDetailPage() {
  const { id = '' } = useParams();
  const { organizationId } = useSitesContext();
  const [openedIn] = useState(organizationId);
  if (openedIn !== organizationId) return <Navigate to={back} replace />;
  return <DealCard key={id} path={'/deals/' + encodeURIComponent(id)} />;
}

function DealCard({ path }: { path: string }) {
  const { me } = useAuth();
  const result = useQuery<Deal>(path);
  const mutation = useMutation();
  const deal = result.data;
  const [notice, setNotice] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  useContextGuard(!!comment || rating !== 5, mutation.busy);
  const admin = me?.user?.is_admin || deal?.my_role === 'admin';
  const actions = admin ? [] : dealActions(deal?.available_actions);

  function reload(message: string) {
    setNotice(message);
    setComment('');
    setRating(5);
    result.retry();
  }

  return <div className={page}><div className={stack + ' max-w-5xl'}>
    <Link to={back} className={link}>← Мои сделки</Link>
    {notice && <p role="status" className="rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}
    {!deal ? <section className={panel}><Feedback {...result} /></section> : <>
      <section className={panel + ' grid gap-5'}>
        <div className={row}>
          <div><p className={muted}>Сделка № {deal.id.slice(0, 8)} · {roles[deal.my_role]}</p>
            <h2 className="mt-1 text-2xl font-bold">{deal.item_title}</h2></div>
          <DealStatus status={deal.status} />
        </div>
        <div className={row + ' rounded-xl bg-gray-50 p-4'}>
          <span>{quantity(deal.quantity, deal.unit)} × {money(deal.price_per_unit)}/{UNIT_LABELS[deal.unit]}</span>
          <strong className="text-xl">Итого {money(deal.total_price)}</strong>
        </div>
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Категория', deal.category_name], ['Площадка', deal.site_name], ['Адрес', deal.site_address],
            ['Вес', quantity(deal.total_weight_kg, 'kg')], ['Рекомендуемый транспорт', vehicles[deal.recommended_vehicle] ?? deal.recommended_vehicle],
            ['Способ получения', methods[deal.pickup_method]], ['Покупатель', deal.buyer_name], ['Продавец', deal.seller_name],
            ['Создана', dateTime(deal.created_at)], ['Подтверждена', deal.confirmed_at && dateTime(deal.confirmed_at)],
            ['Завершена', deal.completed_at && dateTime(deal.completed_at)], ['Отменена', deal.cancelled_at && dateTime(deal.cancelled_at)],
          ].map(([label, value]) => value && <div key={label}>
            <dt className={muted}>{label}</dt><dd className="mt-1 font-medium wrap-anywhere">{value}</dd>
          </div>)}
        </dl>
        {actions.length > 0 && <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-4">
          {actions.map(action => <button key={action} disabled={mutation.busy}
            className={action === 'cancel' || action === 'reject' ? danger : primary}
            onClick={() => {
              if (action === 'cancel' && !window.confirm('Отменить сделку? Восстановить её будет нельзя.')) return;
              setNotice('');
              void mutation.send(path + '/' + action, undefined, () => reload('Статус сделки обновлён.'));
            }}>{actionLabels[action]}</button>)}
        </div>}
        {deal.status !== 'completed' && <Alert message={mutation.error} />}
      </section>
      {deal.status === 'completed' && <section className={panel}>
        <h2 className={title}>Отзывы</h2>
        {!deal.reviews?.length ? <Empty>Отзывов пока нет.</Empty> : deal.reviews.map(review => <article key={review.id} className="py-4">
          <div className={row}><strong>{roles[review.side]} · {review.rating} из 5</strong>
            <span className={muted}>{dateTime(review.created_at)}</span></div>
          <p className="mt-2 wrap-anywhere">{review.comment}</p>
        </article>)}
        {!admin && hasReview(deal) && <p className={muted}>Вы уже оставили отзыв по этой сделке.</p>}
        {!admin && !hasReview(deal) && deal.available_actions.includes('review') &&
          <form className="grid gap-3 border-t border-gray-100 pt-4" onSubmit={event => {
            event.preventDefault();
            setNotice('');
            void mutation.send(path + '/reviews', { rating, comment: comment.trim() || undefined }, () => reload('Отзыв опубликован.'));
          }}>
            <label>Оценка<select className={input + ' max-w-40'} value={rating} onChange={event => setRating(Number(event.target.value))}>
              {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} из 5</option>)}
            </select></label>
            <label>Комментарий<textarea className={input} rows={3} value={comment} onChange={event => setComment(event.target.value)} /></label>
            <Alert message={mutation.error} />
            <button disabled={mutation.busy} className={primary + ' justify-self-start'}>Отправить отзыв</button>
          </form>}
      </section>}
    </>}
  </div></div>;
}
