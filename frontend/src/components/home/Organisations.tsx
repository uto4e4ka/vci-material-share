import React from 'react';
import { ORGANISATIONS, type Organisation } from '../../data/mockDashboard';
import { Card, Icon } from './ui';

const OrganisationCard: React.FC<{ org: Organisation }> = ({ org }) => (
  <article className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-gray-50 shadow-sm transition-shadow hover:shadow-md">
    {org.image ? (
      <img src={org.image} alt={org.name} className="h-[138px] w-full object-cover" />
    ) : (
      <div className={`h-[138px] w-full bg-gradient-to-br ${org.cover} flex items-center justify-center`}>
        <span className="text-4xl font-bold text-white/80">{org.initials}</span>
      </div>
    )}

    <div className="flex flex-1 flex-col gap-1 px-4 pt-3.5 pb-4">
      <h3 className="text-lg font-semibold text-gray-900">{org.name}</h3>
      <p className="text-sm text-gray-500">{org.industry}</p>

      <div className="mt-auto flex items-center justify-between pt-4">
        <span className="inline-flex items-center gap-1.5 text-[13px] text-gray-500">
          <Icon name="pin" className="w-3.5 h-3.5" />
          {org.city}
        </span>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-800 hover:text-green-600"
        >
          Открыть
          <Icon name="arrow" className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </article>
);

export const Organisations: React.FC = () => {
  return (
    <Card className="flex flex-col gap-5 p-[30px]">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-gray-900">Мои организации</h2>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-900 hover:bg-gray-50"
        >
          Все организации
          <Icon name="arrow" className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-5">
        {ORGANISATIONS.map((org) => (
          <OrganisationCard key={org.id} org={org} />
        ))}

        <button
          type="button"
          className="flex min-h-[250px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 text-sm font-semibold text-gray-500 hover:border-green-300 hover:text-green-600"
        >
          <Icon name="plus" className="w-5 h-5" />
          Добавить организацию
        </button>
      </div>
    </Card>
  );
};
