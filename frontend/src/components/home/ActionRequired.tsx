import React from 'react';
import { ACTION_ITEMS } from '../../data/mockDashboard';
import { Avatar, Button, Card, LinkArrow, Pill, SectionTitle } from './ui';

export const ActionRequired: React.FC = () => {
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        title={
          <span className="inline-flex items-center gap-2.5">
            Требует вашего действия <Pill tone="red">{ACTION_ITEMS.length}</Pill>
          </span>
        }
        right={<LinkArrow>Все задачи</LinkArrow>}
      />

      <ul className="flex flex-col gap-3">
        {ACTION_ITEMS.map((item) => (
          <li key={item.id} className="flex items-center gap-3 rounded-[14px] bg-gray-50 p-3">
            <Avatar tone={item.tone}>{item.initials}</Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900">{item.title}</p>
              <p className="text-[13px] text-gray-500 truncate">{item.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              {item.actions.map((action) => (
                <Button
                  key={action.label}
                  size="sm"
                  variant={action.primary ? 'primary' : 'secondary'}
                  icon={action.icon}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
};
