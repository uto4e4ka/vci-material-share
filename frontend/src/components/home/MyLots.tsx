import React from 'react';
import { MY_LOTS } from '../../data/mockDashboard';
import { Button, Card, LinkArrow, Pill, SectionTitle } from './ui';

const COLUMNS = 'grid grid-cols-[minmax(200px,1fr)_120px_170px_100px_110px_200px_100px] items-center gap-4';

export const MyLots: React.FC = () => {
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        title="Мои активные лоты"
        right={
          <div className="flex items-center gap-4">
            <LinkArrow>Все лоты</LinkArrow>
            <Button size="sm" icon="plus">
              Выставить остаток
            </Button>
          </div>
        }
      />

      <div className="overflow-x-auto">
        <div className="min-w-[1100px] flex flex-col gap-2">
          <div className={`${COLUMNS} px-4 py-1 text-xs font-semibold uppercase text-gray-500`}>
            <span>Лот</span>
            <span>Объём</span>
            <span>Статус</span>
            <span>Отклики</span>
            <span>Просмотры</span>
            <span>Срок хранения</span>
            <span />
          </div>

          {MY_LOTS.map((lot) => (
            <div key={lot.id} className={`${COLUMNS} rounded-[14px] bg-gray-50 px-4 py-3 text-sm text-gray-700`}>
              <div>
                <p className="font-semibold text-gray-900">Лот {lot.number}</p>
                <p className="text-[13px] text-gray-500">{lot.material}</p>
              </div>
              <span>{lot.volume}</span>
              <span>
                <Pill tone={lot.status.tone}>{lot.status.label}</Pill>
              </span>
              <span>{lot.responses ?? '—'}</span>
              <span>{lot.views ?? '—'}</span>
              <span className="flex items-center gap-2">
                {lot.storageUntil ?? '—'}
                {lot.daysLeft !== undefined && <Pill tone="red">{lot.daysLeft} дня</Pill>}
              </span>
              <span className="flex justify-end">
                <LinkArrow>Открыть</LinkArrow>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
};
