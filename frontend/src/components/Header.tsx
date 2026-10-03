import React from 'react';

export const Header: React.FC = () => {
  return (
    <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shadow-sm">
      <div className="flex items-center gap-3">
        {/* Иконка зеленого пина с двумя стрелками */}
        <svg 
          width="36" 
          height="42" 
          viewBox="0 0 100 120" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
          className="h-10 w-auto"
        >
          {/* Зеленый маркер */}
          <path 
            d="M50 0C22.3858 0 0 22.3858 0 50C0 85 50 120 50 120C50 120 100 85 100 50C100 22.3858 77.6142 0 50 0Z" 
            fill="#10B981"
          />
          {/* Стрелки внутри */}
          <path 
            d="M50 25C37.3 25 27 34.1 25.4 46H32.6C34.1 38.1 41.3 32 50 32C55.6 32 60.5 34.5 63.8 38.5L56 44H75V25L68.7 31.3C64 27.4 57.3 25 50 25Z" 
            fill="white"
          />
          <path 
            d="M50 75C62.7 75 73 65.9 74.6 54H67.4C65.9 61.9 58.7 68 50 68C44.4 68 39.5 65.5 36.2 61.5L44 56H25V75L31.3 68.7C36 72.6 42.7 75 50 75Z" 
            fill="white"
          />
        </svg>

        <div className="flex flex-col">
          <span className="text-2xl font-bold text-gray-900 tracking-tight leading-none">
            MaterialShare
          </span>
          <span className="text-xs text-gray-500 mt-1">
            Шеринг и шеринг-экономика стройматериалов
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button className="text-gray-600 hover:text-gray-900 font-medium text-sm transition-colors">
          Объявления
        </button>
        <button className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm px-4 py-2 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
          <span>+</span> Поделиться материалом
        </button>
      </div>
    </header>
  );
};