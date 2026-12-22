import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  getActiveNavId,
  getNavItemsForRole,
  menuRoleFromAuth,
  type NavItem,
  type NavItemId,
} from '../config/nav';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { ContextSwitcher } from './ContextSwitcher';
import { SantaHat } from './NewYearDecor';
import logoIcon from '../assets/logo_main.png';

interface NavigationMenuProps {
  newYearEnabled: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

function NavIcon({ id }: { id: NavItemId }) {
  const className = 'w-5 h-5 shrink-0'; 
  
  switch (id) {
    case 'home':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      );
    case 'map':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      );
    case 'warehouse':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11"/>
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z"/>
          <path d="M6 13h12"/>
          <path d="M6 17h12"/>
        </svg>
      );
    case 'sites':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="m12.681 4.24.834-.715a1.45 1.45 0 011.88 0l5.09 4.364A1.45 1.45 0 0121 9v6.546a1.45 1.45 0 01-1 1.381"/>
          <path d="M15.485 11.889A1.45 1.45 0 0116 13v6.546A1.454 1.454 0 0114.546 21H4.364a1.454 1.454 0 01-1.454-1.454V13a1.45 1.45 0 01.515-1.111l5.09-4.364a1.45 1.45 0 011.88 0z"/>
          <path d="M7.41 20.546v-4a1 1 0 011-1h2a1 1 0 011 1v4"/>
        </svg>
      );
    case 'sales':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 19V5"/>
          <path d="m5 12 7-7 7 7"/>
        </svg>
      );
    case 'purchases':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 5v14"/>
          <path d="m19 12-7 7-7-7"/>
        </svg>
      );
    case 'admin':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
        </svg>
      );
  }
}

function NavItemLink({
  item,
  isActive,
  showLabel,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  showLabel: boolean;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      aria-label={item.label}
      className={`flex items-center rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 ${
        showLabel ? 'min-h-12 w-full pr-4' : 'w-12 h-12 justify-center mx-auto'
      } ${
        isActive
          ? 'bg-emerald-50 text-emerald-600 font-medium'
          : 'text-gray-600 active:bg-gray-50 md:hover:bg-gray-50 md:hover:text-gray-900'
      }`}
    >
      <div className={`flex items-center justify-center shrink-0 ${showLabel ? 'w-12 ml-3' : 'w-full'}`}>
        <NavIcon id={item.id} />
      </div>
      
      {/* Текст меню */}
      {showLabel && <span className="text-[15px] whitespace-nowrap ml-1">{item.label}</span>}
    </NavLink>
  );
}

export const NavigationMenu: React.FC<NavigationMenuProps> = ({
  newYearEnabled,
  mobileOpen,
  onMobileClose,
}) => {
  const { me } = useAuth();
  const location = useLocation();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const canHover = useMediaQuery('(hover: hover) and (pointer: fine)');

  const role = menuRoleFromAuth(me?.user);
  const items = getNavItemsForRole(role);
  const activeId = getActiveNavId(location.pathname);

  const [expanded, setExpanded] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const collapseTimer = useRef<number | null>(null);
  const swipeStartX = useRef<number | null>(null);

  const clearTimer = () => {
    if (collapseTimer.current !== null) {
      window.clearTimeout(collapseTimer.current);
      collapseTimer.current = null;
    }
  };

  const openPanel = () => {
    clearTimer();
    setExpanded(true);
  };

  const scheduleClose = () => {
    clearTimer();
    collapseTimer.current = window.setTimeout(() => setExpanded(false), 300);
  };

  useEffect(() => () => clearTimer(), []);

  useEffect(() => {
    if (!isDesktop || canHover || !expanded) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) {
        setExpanded(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isDesktop, canHover, expanded]);

  const navList = (showLabel: boolean, onNavigate?: () => void) => (
    <nav className="px-3 pb-4" aria-label="Основное меню">
      {items.map((item, index) => (
        <div key={item.id}>
          {index > 0 && showLabel && <div className="h-px bg-gray-100 mx-2" />}
          <NavItemLink
            item={item}
            isActive={activeId === item.id}
            showLabel={showLabel}
            onNavigate={onNavigate}
          />
        </div>
      ))}
    </nav>
  );

  const logo = (
    <span className="relative block size-10 shrink-0">
      <img src={logoIcon} alt="" className="size-full object-contain" />
      {newYearEnabled && <SantaHat />}
    </span>
  );

  if (!isDesktop) {
    if (!mobileOpen) return null;

    return (
      <div className="fixed inset-0 z-50 md:hidden">
        <button
          type="button"
          className="absolute inset-0 top-14 bg-black/40"
          aria-label="Закрыть меню"
          onClick={onMobileClose}
        />
        <aside
          className="absolute top-14 bottom-0 left-0 w-[min(100%,320px)] bg-white shadow-xl flex flex-col overflow-y-auto"
          onTouchStart={(event) => {
            swipeStartX.current = event.changedTouches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const start = swipeStartX.current;
            swipeStartX.current = null;
            const end = event.changedTouches[0]?.clientX;
            if (start != null && end != null && start - end > 50) onMobileClose();
          }}
        >
          <div className="h-14 flex items-center gap-2 px-4">
            {logo}
            <span className="font-semibold text-lg text-gray-900">MaterialShare</span>
          </div>
          {role === 'user' && (
            <div className="px-4 pb-3">
              <ContextSwitcher className="h-11 w-full min-h-[44px] rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900" />
            </div>
          )}
          {navList(true, onMobileClose)}
        </aside>
      </div>
    );
  }

  return (
    <aside
      ref={panelRef}
      onMouseEnter={canHover ? openPanel : undefined}
      onMouseLeave={canHover ? scheduleClose : undefined}
      onFocusCapture={openPanel}
      onBlurCapture={(event) => {
        if (!panelRef.current?.contains(event.relatedTarget as Node)) {
          scheduleClose();
        }
      }}
      className={`fixed top-0 left-0 h-screen bg-white border-r border-gray-200 z-40 flex flex-col overflow-hidden shadow-lg transition-[width] duration-200 ease-in-out ${
        expanded ? 'w-[240px]' : 'w-[88px]'
      }`}
    >
            <button
        type="button"
        className="h-14 flex items-center my-2 min-w-max outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl mx-auto"
        onClick={() => {
          if (!canHover) setExpanded((value) => !value);
        }}
        aria-expanded={expanded}
        aria-label="MaterialShare"
      >
        <div className={`flex items-center justify-center shrink-0 transition-all duration-200 ${expanded ? 'w-12 ml-3' : 'w-12'}`}>
          {logo}
        </div>
        
        <span
          className={`font-semibold text-xl text-gray-900 whitespace-nowrap transition-opacity duration-200 pr-4 ${
            expanded ? 'opacity-100' : 'opacity-0 hidden'
          }`}
        >
          MaterialShare
        </span>
      </button>
      {navList(expanded)}
    </aside>
  );
};
