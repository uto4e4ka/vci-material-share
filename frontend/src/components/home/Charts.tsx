import React, { useState } from 'react';
import { LOTS_DYNAMICS, MATERIALS_SHARE } from '../../data/mockDashboard';
import { Card, Pill, Segmented, SectionTitle } from './ui';

const INCOMING = '#06B6D4';
const OUTGOING = '#F59E0B';

// Плавная кривая через точки
function smoothPath(points: [number, number][]) {
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M ${x} ${y}`;
      const [px, py] = points[i - 1];
      const mx = (px + x) / 2;
      return `C ${mx} ${py} ${mx} ${y} ${x} ${y}`;
    })
    .join(' ');
}

const LotsChart: React.FC = () => {
  const [period, setPeriod] = useState<7 | 30 | 90>(7);
  const data = LOTS_DYNAMICS[period];
  const last = data.labels.length - 1;
  const [hover, setHover] = useState<number>(Math.min(3, last));
  const active = Math.min(hover, last);

  const W = 1000;
  const H = 220;
  const max = Math.ceil(Math.max(...data.incoming, ...data.outgoing) / 10) * 10;
  const ticks = [0, max / 3, (max * 2) / 3, max].map(Math.round);
  const x = (i: number) => (i / last) * W;
  const y = (v: number) => H - (v / max) * H;
  const series = (values: number[]) => values.map((v, i) => [x(i), y(v)] as [number, number]);

  const incomingPath = smoothPath(series(data.incoming));
  const outgoingPath = smoothPath(series(data.outgoing));
  const area = (path: string) => `${path} L ${W} ${H} L 0 ${H} Z`;

  const total = (values: number[]) => values[values.length - 1];
  const delta = (values: number[]) => Math.round(((values[values.length - 1] - values[0]) / values[0]) * 100);

  return (
    <Card className="flex flex-col gap-5 xl:col-span-2">
      <SectionTitle
        title="Динамика лотов"
        subtitle="Открытые лоты по периодам"
        right={
          <Segmented
            options={[
              { value: 7 as const, label: '7 дней' },
              { value: 30 as const, label: '30 дней' },
              { value: 90 as const, label: '90 дней' },
            ]}
            value={period}
            onChange={(value) => {
              setPeriod(value);
              setHover(LOTS_DYNAMICS[value].labels.length - 1);
            }}
          />
        }
      />

      <div className="flex gap-10">
        {[
          { label: 'Входящие лоты', color: INCOMING, values: data.incoming },
          { label: 'Исходящие лоты', color: OUTGOING, values: data.outgoing },
        ].map(({ label, color, values }) => {
          const d = delta(values);
          return (
            <div key={label} className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-gray-500">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                {label}
              </span>
              <span className="inline-flex items-center gap-2.5">
                <span className="text-[28px] font-bold text-gray-900">{total(values)}</span>
                <Pill tone={d >= 0 ? 'green' : 'red'}>
                  {d >= 0 ? '↑' : '↓'} {Math.abs(d)}%
                </Pill>
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex gap-3">
        <div className="flex flex-col justify-between h-[220px] text-xs text-gray-400 -my-2">
          {[...ticks].reverse().map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>

        <div className="flex-1">
          <div
            className="relative h-[220px]"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setHover(Math.round(((e.clientX - rect.left) / rect.width) * last));
            }}
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
              <defs>
                <linearGradient id="lots-in" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={INCOMING} stopOpacity="0.22" />
                  <stop offset="1" stopColor={INCOMING} stopOpacity="0" />
                </linearGradient>
                <linearGradient id="lots-out" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={OUTGOING} stopOpacity="0.18" />
                  <stop offset="1" stopColor={OUTGOING} stopOpacity="0" />
                </linearGradient>
              </defs>
              {ticks.map((tick) => (
                <line
                  key={tick}
                  x1="0"
                  x2={W}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={tick ? '#EEF0F3' : '#D1D5DB'}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <path d={area(outgoingPath)} fill="url(#lots-out)" />
              <path d={area(incomingPath)} fill="url(#lots-in)" />
              <line
                x1={x(active)}
                x2={x(active)}
                y1="0"
                y2={H}
                stroke="#9CA3AF"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
              <path d={outgoingPath} fill="none" stroke={OUTGOING} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
              <path d={incomingPath} fill="none" stroke={INCOMING} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>

            {[
              { values: data.incoming, color: INCOMING },
              { values: data.outgoing, color: OUTGOING },
            ].map(({ values, color }) => (
              <span
                key={color}
                className="absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full bg-white border-[2.5px] pointer-events-none"
                style={{ left: `${(active / last) * 100}%`, top: `${(y(values[active]) / H) * 100}%`, borderColor: color }}
              />
            ))}

            <div
              className="absolute top-0 z-10 rounded-[10px] border border-gray-200 bg-white px-3 py-2.5 shadow-lg pointer-events-none"
              style={
                active / last > 0.7
                  ? { right: `${(1 - active / last) * 100}%`, marginRight: 14 }
                  : { left: `${(active / last) * 100}%`, marginLeft: 14 }
              }
            >
              <p className="text-xs font-medium text-gray-500">{data.labels[active]}</p>
              {[
                { label: 'Входящие', color: INCOMING, value: data.incoming[active] },
                { label: 'Исходящие', color: OUTGOING, value: data.outgoing[active] },
              ].map((row) => (
                <p key={row.label} className="mt-1.5 flex items-center gap-2 text-[13px] text-gray-700 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full" style={{ background: row.color }} />
                  {row.label} <b className="text-gray-900">{row.value}</b>
                </p>
              ))}
            </div>
          </div>

          <div className="relative h-5 mt-2 text-xs text-gray-400">
            {data.labels.map((label, i) => (
              <span
                key={label}
                className={`absolute -translate-x-1/2 ${i === active ? 'font-semibold text-gray-900' : ''}`}
                style={{ left: `${(i / last) * 100}%` }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
};

const MaterialsShare: React.FC = () => {
  const total = MATERIALS_SHARE.reduce((sum, item) => sum + item.count, 0);
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const gap = 3;
  const segments = MATERIALS_SHARE.map((item, i) => ({
    ...item,
    length: (item.count / total) * circumference,
    offset: (MATERIALS_SHARE.slice(0, i).reduce((sum, prev) => sum + prev.count, 0) / total) * circumference,
  }));

  return (
    <Card className="flex flex-col gap-5">
      <SectionTitle title="Материалы в лотах" subtitle="Доля по категориям за 7 дней" />

      <div className="flex flex-col sm:flex-row items-center gap-7">
        <div className="relative w-[170px] h-[170px] shrink-0">
          <svg viewBox="0 0 170 170" className="w-full h-full -rotate-90">
            {segments.map((item) => (
              <circle
                key={item.name}
                cx="85"
                cy="85"
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth="20"
                strokeDasharray={`${item.length - gap} ${circumference - item.length + gap}`}
                strokeDashoffset={-item.offset}
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-gray-900">{total}</span>
            <span className="text-[13px] text-gray-500">лотов</span>
          </div>
        </div>

        <ul className="flex-1 w-full flex flex-col gap-4">
          {MATERIALS_SHARE.map((item) => {
            const share = Math.round((item.count / total) * 100);
            return (
              <li key={item.name} className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="w-2 h-2 rounded-full" style={{ background: item.color }} />
                  <span className="flex-1 font-medium text-gray-700">{item.name}</span>
                  <span className="text-[13px] text-gray-500">{item.count} лотов</span>
                  <span className="w-10 text-right font-semibold text-gray-900">{share}%</span>
                </div>
                <div className="h-1.5 rounded bg-gray-100">
                  <div className="h-full rounded" style={{ width: `${share}%`, background: item.color }} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="rounded-xl bg-green-50 px-3 py-2.5 text-[13px] font-medium text-green-600">
        Больше всего спрашивают арматуру: 12 запросов за неделю
      </p>
    </Card>
  );
};

export const Charts: React.FC = () => (
  <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
    <LotsChart />
    <MaterialsShare />
  </div>
);
