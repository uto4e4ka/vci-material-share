export const Header = () => {
  return (
    <header className="bg-emerald-700 text-white px-6 py-4 flex items-center justify-between shadow-md z-20">
      <div className="flex items-center space-x-3">
        <span className="text-2xl">♻️</span>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Smart Scrap</h1>
          <p className="text-xs text-emerald-200">Шеринг и шеринг-экономика стройматериалов</p>
        </div>
      </div>
      <div className="flex items-center space-x-4 text-sm font-medium">
        <button className="hover:text-emerald-200 transition-colors">Объявления</button>
        <button className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg transition-colors shadow-sm">
          + Поделиться материалом
        </button>
      </div>
    </header>
  );
};