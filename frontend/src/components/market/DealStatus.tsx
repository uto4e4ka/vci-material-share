import { dealStatuses, type Deal } from '../../market/deals';
import { Pill } from '../home/ui';

export function DealStatus({ status }: Pick<Deal, 'status'>) {
  const tone = status === 'completed' ? 'green' : status === 'confirmed' ? 'blue'
    : status === 'requested' || status === 'proposed' ? 'orange' : 'gray';
  return <Pill tone={tone}>{dealStatuses[status] ?? 'Неизвестный статус'}</Pill>;
}
