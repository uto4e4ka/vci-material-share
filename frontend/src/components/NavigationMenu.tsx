import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';

// Иконки для навигации
import homeIcon from '../assets/home.png';
import planningIcon from '../assets/planning.png';
import mapIcon from '../assets/map.png';
import directoryIcon from '../assets/directory.png';

// Иконка-логотип для шапки и свернутого состояния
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
        <div className="h-12 flex items-center px-[12px] my-3">
          <div className="flex items-center gap-2 min-w-max">
            <div className="w-12 h-12 flex items-center justify-center shrink-0">
              <img 
                src={logoIcon} 
                alt="MaterialShare Logo" 
                className="w-11 h-11 object-contain" 
              />
            </div>
            
            <span
              className={`font-semibold text-xl text-gray-900 tracking-tight whitespace-nowrap transition-opacity duration-200 ${
                isHovered ? 'opacity-100' : 'opacity-0 w-0 pointer-events-none'
              }`}
            >
              MaterialShare
            </span>
          </div>
        </div>

        {/* Пункты меню */}
        <nav className="p-[12px] space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center h-12 px-0 rounded-xl transition-colors min-w-max ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-600 font-medium'
                    : 'text-gray-700 hover:bg-gray-50'
                }`
              }
            >
              {/* Обертка иконки меню: w-12 h-12 */}
              <div className="w-12 h-12 flex items-center justify-center shrink-0">
                <img src={item.icon} alt={item.label} className="w-6 h-6 object-contain" />
              </div>
              
              <span
                className={`ml-2 text-base whitespace-nowrap transition-opacity duration-200 ${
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