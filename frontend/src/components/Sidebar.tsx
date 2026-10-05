import { useState } from 'react';
import type { Material } from '../data/mockMaterials';

interface SidebarProps {
  materials: Material[];
  selectedMaterial: Material | null;
  onSelectMaterial: (material: Material) => void;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  dealTypes: { free: boolean; sale: boolean };
  onDealTypeChange: (type: 'free' | 'sale') => void;
  radius: number;
  onRadiusChange: (radius: number) => void;
  locationName: string;
  onSearchLocation: (query: string) => void;
  onUseMyLocation: () => void;
  isLocating: boolean;
}

export const Sidebar = ({
  materials,
  selectedMaterial,
  onSelectMaterial,
  selectedCategory,
  onCategoryChange,
  dealTypes,
  onDealTypeChange,
  radius,
  onRadiusChange,
  locationName,
  onSearchLocation,
  onUseMyLocation,
  isLocating,
}: SidebarProps) => {
  const [searchInput, setSearchInput] = useState(locationName);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      onSearchLocation(searchInput.trim());
    }
  };

  return (
    <aside className="w-80 h-full bg-white border-r border-gray-200 flex flex-col z-10 shadow-md">
      {/* Блок фильтров */}
      <div className="p-4 border-b border-gray-200 space-y-4">
        <h2 className="text-lg font-bold text-gray-800">Фильтры</h2>

        {/* Локация и точка отсчета */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Точка отсчета (Город / Адрес)
          </label>
          <form onSubmit={handleSearchSubmit} className="flex gap-1.5 mb-1.5">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Например: Москва или Казань"
              className="flex-1 p-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-medium transition-colors"
            >
              Найти
            </button>
          </form>

          <button
            type="button"
            onClick={onUseMyLocation}
            disabled={isLocating}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-medium transition-colors disabled:opacity-50"
          >
            <span>📍</span>
            <span>{isLocating ? 'Определяем геопозицию...' : 'Использовать моё местоположение'}</span>
          </button>
        </div>

        {/* Фильтр по категории */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Категория материалов
          </label>
          <select 
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Все категории</option>
            <option value="Кирпич и блоки">Кирпич и блоки</option>
            <option value="Сухие смеси">Сухие смеси</option>
            <option value="Металлопрокат">Металлопрокат</option>
          </select>
        </div>

        {/* Фильтр по типу сделки */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Тип сделки
          </label>
          <div className="space-y-1 text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox" 
                checked={dealTypes.free}
                onChange={() => onDealTypeChange('free')}
                className="rounded text-emerald-600 focus:ring-emerald-500" 
              />
              <span>Отдам бесплатно / Самовывоз</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox" 
                checked={dealTypes.sale}
                onChange={() => onDealTypeChange('sale')}
                className="rounded text-emerald-600 focus:ring-emerald-500" 
              />
              <span>Продажа</span>
            </label>
          </div>
        </div>

        {/* Фильтр по радиусу (км) */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-sm font-medium text-gray-700">
              Радиус поиска
            </label>
            <span className="text-xs font-semibold text-emerald-600">
              {radius === 0 ? 'Без ограничений' : `до ${radius} км`}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={radius}
            onChange={(e) => onRadiusChange(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>
      </div>

      {/* Список объявлений */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
          Найдено объявлений ({materials.length})
        </h3>

        {materials.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">
            По выбранным фильтрам ничего не найдено
          </p>
        ) : (
          materials.map((item) => {
            const isSelected = selectedMaterial?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => onSelectMaterial(item)}
                className={`p-3 border rounded-lg cursor-pointer transition-all bg-white ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30'
                    : 'border-gray-200 hover:border-emerald-400 hover:shadow-sm'
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <h4 className="font-semibold text-sm text-gray-900 leading-snug">
                    {item.title}
                  </h4>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      item.dealType === 'free'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {item.dealType === 'free' ? 'Бесплатно' : `${item.price} ₽`}
                  </span>
                </div>

                <p className="text-xs text-gray-500 mb-1">
                  Количество: <span className="font-medium text-gray-700">{item.quantity}</span>
                </p>

                <p className="text-xs text-gray-400 truncate">
                  📍 {item.location}
                </p>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};