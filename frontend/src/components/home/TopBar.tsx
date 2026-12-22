import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { redirectToKeycloak } from '../../auth/keycloak';
import { saveReturnPath } from '../../auth/returnPath';
import { initials, shortName } from '../../auth/userName';
import { getPageTitle } from '../../config/nav';
import { ContextSwitcher } from '../ContextSwitcher';
import { Snowflake } from '../NewYearDecor';
import { Icon } from './ui';

type TopBarMode = 'desktop' | 'mobile';

interface TopBarProps {
  mode?: TopBarMode;
  newYearEnabled: boolean;
  onToggleNewYear: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ mode = 'desktop', newYearEnabled, onToggleNewYear }) => {
  const { status, me, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isGuest = status === 'anonymous';

  const goAuth = (mode: 'login' | 'register') => {
    saveReturnPath(`${location.pathname}${location.search}`);
    redirectToKeycloak(mode);
  };

  const guestActions = (
    <div className={`flex items-center ${mode === 'mobile' ? 'gap-1' : 'gap-2 shrink-0'}`}>
      <button
        type="button"
        onClick={() => goAuth('login')}
        className={`rounded-xl font-medium text-gray-900 hover:bg-gray-50 ${
          mode === 'mobile' ? 'px-2 py-1.5 text-xs' : 'h-10 px-4 text-sm border border-gray-200 bg-white'
        }`}
      >
        Войти
      </button>
      <button
        type="button"
        onClick={() => goAuth('register')}
        className={`rounded-xl font-medium text-white bg-green-600 hover:bg-green-700 ${
          mode === 'mobile' ? 'px-2 py-1.5 text-xs' : 'h-10 px-4 text-sm'
        }`}
      >
        Регистрация
      </button>
    </div>
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fullName = me?.user?.full_name ?? me?.name;
  const isHome = location.pathname === '/';
  const title = getPageTitle(location.pathname);

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const bell = (
    <Link to={me?.user?.is_admin ? '/admin/complaints' : '/#tasks'}
      className="relative p-2 rounded-xl text-gray-700 hover:bg-gray-50" aria-label="Уведомления"
      onClick={() => document.getElementById('tasks')?.scrollIntoView()}>
      <Icon name="bell" className="w-6 h-6" />
    </Link>
  );

  const profileMenu = (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-gray-50"
        aria-expanded={menuOpen}
      >
        <span className="w-7 h-7 rounded-full bg-green-50 text-green-600 text-xs font-bold flex items-center justify-center">
          {initials(fullName)}
        </span>
        {mode === 'desktop' && (
          <span className="text-sm text-gray-900 whitespace-nowrap">{shortName(fullName)}</span>
        )}
      </button>
      {menuOpen && (
        <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
          <Link
            to="/profile"
            className="block rounded-lg px-3 py-2 text-sm text-gray-900 hover:bg-gray-50"
            onClick={() => setMenuOpen(false)}
          >
            Профиль
          </Link>
          <Link
            to="/organizations"
            className="block rounded-lg px-3 py-2 text-sm text-gray-900 hover:bg-gray-50"
            onClick={() => setMenuOpen(false)}
          >
            Организации
          </Link>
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
  );

  const newYearToggle = (
    <button
      type="button"
      aria-label="Новогоднее оформление"
      aria-pressed={newYearEnabled}
      title="Новогоднее оформление"
      onClick={onToggleNewYear}
      className="grid size-9 shrink-0 place-items-center rounded-xl text-sm hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-green-600 aria-pressed:bg-green-50 md:size-10"
    >
      <Snowflake className={`w-5 h-5 ${newYearEnabled ? 'text-green-600' : 'text-gray-400'}`} />
    </button>
  );

  if (mode === 'mobile') {
    return (
      <div className="flex items-center gap-1">
        <Link to="/map" className="p-2 rounded-xl text-gray-700 hover:bg-gray-50" aria-label="Поиск">
          <Icon name="search" className="w-5 h-5" />
        </Link>
        {newYearToggle}
        {isGuest ? guestActions : (
          <>
            {bell}
            {profileMenu}
          </>
        )}
      </div>
    );
  }

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-4 flex items-center gap-3">
      {!isHome && (
        <h1 className="text-lg font-medium text-gray-900 whitespace-nowrap shrink-0">{title}</h1>
      )}
      <form role="search" onSubmit={event => {
        event.preventDefault();
        const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
        navigate(q ? '/map?q=' + encodeURIComponent(q) : '/map');
      }} className="flex-1 min-w-0 flex items-center gap-2 h-10 px-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-500">
        <Icon name="search" className="w-4 h-4 shrink-0" />
        <input
          type="search"
          placeholder="Поиск материалов" name="q" maxLength={100} aria-label="Поиск материалов на карте"
          className="w-full bg-transparent outline-none text-gray-900 placeholder:text-gray-500"
        />
      </form>
      {newYearToggle}
      {isGuest ? (
        guestActions
      ) : (
        <>
          <ContextSwitcher className="h-10 max-w-48 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900" />
          {bell}
          {profileMenu}
        </>
      )}
    </header>
  );
};
