import React from 'react';
import { Icon } from './ui';

export const TopBar: React.FC = () => {
  return (
    <div className="flex justify-center">
      <div className="w-full max-w-[984px] flex items-center gap-4 bg-white rounded-2xl border border-gray-200 px-4 py-1.5 shadow-sm">
        <label className="flex-1 flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-500 focus-within:border-green-500">
          <Icon name="search" className="w-4 h-4 shrink-0" />
          <input
            type="search"
            placeholder="Поиск"
            className="w-full bg-transparent outline-none text-gray-900 placeholder:text-gray-500"
          />
        </label>

        <button type="button" className="relative p-2.5 rounded-xl text-gray-700 hover:bg-gray-50" aria-label="Уведомления">
          <Icon name="bell" className="w-6 h-6" />
          <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-green-600 text-[9px] font-bold text-white flex items-center justify-center">
            3
          </span>
        </button>

        <button type="button" className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-gray-50">
          <span className="w-7 h-7 rounded-full bg-green-50 text-green-600 text-xs font-bold flex items-center justify-center">
            РП
          </span>
          <span className="text-sm font-semibold text-gray-900">Роман П.</span>
          <Icon name="chevronDown" className="w-4 h-4 text-gray-500" />
        </button>
      </div>
    </div>
  );
};
