import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContextGuard, useMutation } from '../../hooks/useApi';
import { money, quantity } from '../../market/format';
import { methods, orderAmount, orderRestriction, pickupMethods, type Method, type Offer, type Point } from '../../market/offers';
import { Alert } from './Feedback';
import { PointPicker } from './PointPicker';
import { input, muted, primary, row, secondary, title } from './styles';

export function OrderDialog({ offer, center, close }: { offer: Offer; center: Point; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const choices = pickupMethods(offer);
  const [method, setMethod] = useState<Method>(choices[0]);
  const [amount, setAmount] = useState(String(offer.min_quantity));
  const [address, setAddress] = useState('');
  const [point, setPoint] = useState<Point | null>(null);
  const mutation = useMutation();
  const count = orderAmount(amount, offer);
  const delivery = method !== 'self_pickup';
  const reason = orderRestriction(offer) || (!count ? 'Проверьте количество и точность до двух знаков.' :
    delivery && (!point || !address.trim()) ? 'Укажите адрес и точку доставки.' : '');
  useContextGuard(true, mutation.busy);
  useEffect(() => { dialog.current?.showModal(); }, []);

  return <dialog ref={dialog} aria-labelledby="order-title" onCancel={event => {
    event.preventDefault();
    if (!mutation.busy) close();
  }} className="m-auto max-h-[92dvh] w-[min(94vw,540px)] rounded-2xl p-5 backdrop:bg-black/40">
    <form className="grid gap-4" onSubmit={event => {
      event.preventDefault();
      if (reason || !count) return;
      void mutation.send<{ id: string }>('/orders', {
        request_item_id: offer.request_item_id, quantity: count, pickup_method: method,
        ...(delivery && { destination_location: point, destination_address: address.trim() }),
      }, deal => navigate('/deals/' + encodeURIComponent(deal.id)));
    }}>
      <div><h2 id="order-title" className={title}>Оформить заказ</h2><p className={muted}>{offer.title} · {offer.site_name}</p></div>
      <label>Количество от {quantity(offer.min_quantity, offer.unit)} до {quantity(offer.free_quantity, offer.unit)}
        <input required className={input} inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} />
      </label>
      <label>Способ получения
        <select className={input} value={method} onChange={event => setMethod(event.target.value as Method)}>
          {choices.map(key => <option key={key} value={key}>{methods[key]}</option>)}
        </select>
      </label>
      {delivery && <>
        <label>Адрес доставки<input className={input} required value={address} onChange={event => setAddress(event.target.value)} /></label>
        <PointPicker center={center} point={point} onChange={setPoint} />
        <p className={muted}>Расстояние от площадки продавца должно превышать 100 м.</p>
      </>}
      {count && <div className={row}>Стоимость материала <strong className={title}>{money(count * offer.price_per_unit)}</strong></div>}
      {reason && <p className={muted}>{reason}</p>}
      <Alert message={mutation.error} />
      <div className={row}>
        <button type="button" className={secondary} disabled={mutation.busy} onClick={close}>Отмена</button>
        <button className={primary} disabled={!!reason || mutation.busy}>{mutation.busy ? 'Отправка…' : 'Подтвердить заказ'}</button>
      </div>
    </form>
  </dialog>;
}
