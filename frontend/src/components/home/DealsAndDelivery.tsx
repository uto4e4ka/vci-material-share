import React from 'react';
import { DEALS, DELIVERIES } from '../../data/mockDashboard';
import { Avatar, Card, Icon, LinkArrow, Pill, SectionTitle } from './ui';

export const DealsAndDelivery: React.FC = () => (
  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
    <Card className="flex flex-col gap-4">
      <SectionTitle title="История последних сделок" right={<LinkArrow>Все сделки</LinkArrow>} />
      <ul className="flex flex-col gap-3">
        {DEALS.map((deal) => (
          <li key={deal.id} className="flex items-center gap-3 rounded-[14px] bg-gray-50 p-3">
            <Avatar>{deal.initials}</Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{deal.title}</p>
              <p className="text-[13px] text-gray-500 truncate">{deal.subtitle}</p>
            </div>
            <Pill tone={deal.status.tone}>{deal.status.label}</Pill>
          </li>
        ))}
      </ul>
    </Card>

    <Card className="flex flex-col gap-4">
      <SectionTitle
        title="Доставка сегодня"
        subtitle="↓ — получаете, ↑ — отправляете"
        right={<LinkArrow>Расписание</LinkArrow>}
      />
      <ul className="flex flex-col gap-3">
        {DELIVERIES.map((item) => (
          <li key={item.id} className="flex items-center gap-3 rounded-[14px] bg-gray-50 p-3">
            <span className="w-11 text-[13px] font-semibold text-gray-700">{item.time}</span>
            <Icon
              name={item.direction === 'in' ? 'arrowDown' : 'arrowUp'}
              className={`w-4 h-4 shrink-0 ${item.direction === 'in' ? 'text-green-600' : 'text-cyan-500'}`}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{item.lot}</p>
              <p className="text-[13px] text-gray-500 truncate">{item.details}</p>
            </div>
            <Pill tone={item.status.tone}>{item.status.label}</Pill>
          </li>
        ))}
      </ul>
    </Card>
  </div>
);
