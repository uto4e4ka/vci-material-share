import React from 'react';
import { Icon, type IconName } from './ui';

const PeriodBadge: React.FC = () => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-50 border border-gray-100 px-2.5 py-1 text-xs text-gray-600 whitespace-nowrap">
    <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
    За 30 дней
  </span>
);

const CardHead: React.FC<{ icon: IconName; iconClass: string; eyebrow: string; title: string; badge?: boolean }> = ({
  icon,
  iconClass,
  eyebrow,
  title,
  badge = true,
}) => (
  <div className="flex items-start justify-between gap-3">
    <div className="flex items-center gap-2.5">
      <Icon name={icon} className={`w-5 h-5 shrink-0 ${iconClass}`} />
      <div>
        <p className="text-[11px] uppercase tracking-wide text-gray-500">{eyebrow}</p>
        <p className="text-sm text-gray-900">{title}</p>
      </div>
    </div>
    {badge && <PeriodBadge />}
  </div>
);

// Маленький график-тренд в карточке
const Sparkline: React.FC<{ points: number[]; color: string; id: string }> = ({ points, color, id }) => {
  const w = 130;
  const h = 44;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const coords = points.map((p, i) => [
    (i / (points.length - 1)) * (w - 6) + 3,
    h - 4 - ((p - min) / (max - min || 1)) * (h - 10),
  ]);
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const [lx, ly] = coords[coords.length - 1];

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${lx},${h} L3,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="4" fill="white" stroke={color} strokeWidth="2" />
    </svg>
  );
};

const LotsCard: React.FC<{
  direction: 'in' | 'out';
  value: number;
  total: number;
  delta: number;
  trend: number[];
}> = ({ direction, value, total, delta, trend }) => {
  const isIn = direction === 'in';
  const up = delta >= 0;
  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-7 shadow-[0_2px_6px_rgba(15,47,46,0.03),0_10px_30px_-5px_rgba(15,47,46,0.06)] flex flex-col gap-6">
      <CardHead
        icon={isIn ? 'arrowDown' : 'arrowUp'}
        iconClass={isIn ? 'text-green-600' : 'text-cyan-500'}
        eyebrow={isIn ? 'Входящие лоты' : 'Исходящие лоты'}
        title={isIn ? 'Открытые лоты на получение' : 'Открытые лоты на отправку'}
      />
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="text-5xl font-extrabold text-gray-900">{value}</span>
            <span className="text-sm text-gray-400">из</span>
            <span className="text-3xl font-extrabold text-gray-500">{total}</span>
          </p>
          <p className="mt-2 text-xs text-gray-500">
            <span className={`font-bold ${up ? 'text-emerald-700' : 'text-red-700'}`}>
              {up ? '↑' : '↓'} {Math.abs(delta)}%
            </span>{' '}
            к прошлому месяцу
          </p>
        </div>
        <Sparkline points={trend} color={isIn ? '#16A34A' : '#06B6D4'} id={`spark-${direction}`} />
      </div>
    </div>
  );
};

export const StatCards: React.FC = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-5">
      <div className="bg-white rounded-3xl border border-slate-200/80 p-7 flex flex-col gap-4">
        <CardHead icon="ruble" iconClass="text-green-600" eyebrow="Экономия" title="Закупка и продажа" />
        <p className="text-4xl font-bold text-gray-900">3 300 ₽</p>
        <div className="space-y-2 text-sm text-gray-600">
          <p>
            Сэкономлено на закупке: <span className="text-gray-900">1 600 ₽</span>
          </p>
          <p>
            Получено за остатки: <span className="text-gray-900">1 700 ₽</span>
          </p>
        </div>
      </div>

      <LotsCard direction="in" value={25} total={42} delta={15} trend={[14, 15, 15, 17, 18, 20, 25]} />
      <LotsCard direction="out" value={15} total={67} delta={-15} trend={[10, 11, 14, 18, 20, 19, 17]} />

      <div className="bg-emerald-50 rounded-3xl border border-emerald-200 p-7 flex flex-col gap-3">
        <CardHead icon="leaf" iconClass="text-green-600" eyebrow="Экология" title="Не попало на полигон" badge={false} />
        <p className="text-[40px] leading-tight font-bold text-gray-900">14,2 т</p>
        <p className="text-sm text-gray-700">≈ 3,1 т CO₂ не выброшено</p>
        <p className="text-sm font-semibold text-green-600">Экономия на вывозе мусора: 46 000 ₽</p>
      </div>
    </div>
  );
};
