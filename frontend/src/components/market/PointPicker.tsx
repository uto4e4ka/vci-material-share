import { defaultCenter, type Point } from '../../market/offers';
import { focusMap } from './focusMap';
import { SitePointMap } from '../sites/SitePointMap';

export function PointPicker({ point, onChange, center = defaultCenter }: {
  point: Point | null; onChange: (point: Point) => void; center?: Point;
}) {
  return <div>
    <div onMouseDownCapture={focusMap} className="relative isolate h-64 overflow-hidden rounded-xl border border-gray-200">
      <SitePointMap center={{ lat: center.lat, lng: center.lon }} focusToken={0} hint=""
        point={point ? { lat: point.lat, lng: point.lon } : null}
        onPointChange={({ lat, lng }) => onChange({ lat, lon: ((lng + 540) % 360) - 180 })} />
    </div>
    <p className="mt-2 text-xs text-gray-500">{point
      ? 'Точка получения ' + point.lat.toFixed(5) + ', ' + point.lon.toFixed(5) + '. Метку можно перетащить.'
      : 'Нажмите на карту, чтобы выбрать точку получения.'}</p>
  </div>;
}
