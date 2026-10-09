import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';

// Иконки для навигации
import homeIcon from '../assets/home.png';
import planningIcon from '../assets/planning.png';
import mapIcon from '../assets/map.png';
import directoryIcon from '../assets/directory.png';

import logoIcon from '../assets/logo_main.png';

export const NavigationMenu: React.FC = () => {
  const [isHovered, setIsHovered] = useState(false);

  const navItems = [
    { to: '/', label: 'Главная', icon: homeIcon },
    { to: '/planning', label: 'Планирование', icon: planningIcon },
    { to: '/map', label: 'Карта', icon: mapIcon },
    { to: '/directory', label: 'Справочник', icon: directoryIcon },
  ];

  return (
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`fixed top-0 left-0 h-screen bg-white border-r border-gray-200 z-50 transition-all duration-300 ease-in-out flex flex-col justify-between shadow-lg ${
        isHovered ? 'w-[291px]' : 'w-[72px]'
      }`}
    >
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        {/* Логотип MaterialShare */}
        <div className="h-16 flex items-center px-5 border-b border-gray-100">
          <div className="flex items-center gap-3 min-w-max">
            <img 
              src={logoIcon} 
              alt="MaterialShare Logo" 
              className="w-8 h-8 object-contain shrink-0" 
            />
            <span
              className={`font-semibold text-lg text-gray-800 transition-opacity duration-200 ${
                isHovered ? 'opacity-100' : 'opacity-0 w-0 pointer-events-none'
              }`}
            >
              MaterialShare
            </span>
          </div>
        </div>

        {/* Пункты меню по макету */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center h-12 px-3 rounded-xl transition-colors min-w-max ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-600 font-medium'
                    : 'text-gray-700 hover:bg-gray-50'
                }`
              }
            >
              <img src={item.icon} alt={item.label} className="w-6 h-6 object-contain shrink-0" />
              <span
                className={`ml-4 text-base whitespace-nowrap transition-opacity duration-200 ${
                  isHovered ? 'opacity-100' : 'opacity-0 w-0 pointer-events-none'
                }`}
              >
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  );
};