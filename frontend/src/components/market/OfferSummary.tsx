import { SALE_TYPE_LABELS } from '../../data/mockSales';
import { UNIT_LABELS } from '../../data/mockWarehouse';
import { money, quantity } from '../../market/format';
import type { Offer } from '../../market/offers';
import { Icon } from '../home/ui';

export function OfferSummary({ offer }: { offer: Offer }) {
  return <div className="flex items-start gap-3">
    {offer.photo_url
      ? <img src={offer.photo_url} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />
      : <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-green-50 text-green-700"><Icon name="box" className="size-6" /></span>}
    <div className="min-w-0 flex-1 text-left wrap-anywhere">
      <div className="text-xs text-gray-500">{SALE_TYPE_LABELS[offer.sale_type]}
        {offer.distance_km != null && ' · ' + Number(offer.distance_km).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' км'}
      </div>
      <h3 className="mt-1 font-semibold">{offer.title}</h3>
      <div className="my-1 flex flex-wrap gap-x-3">
        <strong className="text-green-700">{money(offer.price_per_unit)}/{UNIT_LABELS[offer.unit]}</strong>
        <span>Остаток {quantity(offer.free_quantity, offer.unit)}</span>
      </div>
      <div className="flex items-center gap-1 text-xs text-gray-500"><Icon name="pin" className="size-4 shrink-0" />{offer.site_name}</div>
    </div>
  </div>;
}
