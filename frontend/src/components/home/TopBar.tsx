import React, { useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { initials, shortName } from '../../auth/userName';
import { Icon } from './ui';

export const TopBar: React.FC = () => {
  const { me, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const fullName = me?.user?.full_name ?? me?.name;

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

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-gray-50"
            aria-expanded={menuOpen}
          >
            <span className="w-7 h-7 rounded-full bg-green-50 text-green-600 text-xs font-bold flex items-center justify-center">
              {initials(fullName)}
            </span>
            <span className="text-sm font-semibold text-gray-900">{shortName(fullName)}</span>
            <Icon name="chevronDown" className="w-4 h-4 text-gray-500" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full z-20 mt-2 w-56 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              <p className="px-3 py-2 text-xs text-gray-500 truncate">{me?.email}</p>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Выйти
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
