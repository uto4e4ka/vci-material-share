import React from 'react';
import type { Tone } from '../../data/mockDashboard';

// Общие мелкие компоненты для блоков главной страницы

const TONES: Record<Tone, string> = {
  green: 'bg-green-100 text-green-600',
  blue: 'bg-sky-100 text-sky-600',
  orange: 'bg-orange-50 text-orange-600',
  red: 'bg-red-100 text-red-700',
  gray: 'bg-gray-100 text-gray-500',
  purple: 'bg-violet-100 text-violet-600',
};

const AVATAR_TONES: Record<Tone, string> = {
  green: 'bg-green-50 text-green-600',
  blue: 'bg-sky-100 text-sky-600',
  orange: 'bg-orange-50 text-orange-600',
  red: 'bg-red-50 text-red-600',
  gray: 'bg-gray-100 text-gray-500',
  purple: 'bg-violet-50 text-violet-600',
};

const ICONS = {
  plus: <path d="M5 12h14M12 5v14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  pin: (
    <>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  leaf: (
    <>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z" />
      <path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12" />
    </>
  ),
  bell: (
    <>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  arrowLeft: <path d="M19 12H5M12 19l-7-7 7-7" />,
  arrowDown: <path d="M12 5v14M6 13l6 6 6-6" />,
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  ruble: <path d="M8 21V3h6a5 5 0 0 1 0 10H6M6 17h9" />,
  box: (
    <>
      <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
      <path d="m3 8 9 5 9-5M12 13v8" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4M12 8h.01" />
    </>
  ),
};

export type IconName = keyof typeof ICONS;

export const Icon: React.FC<{ name: IconName; className?: string }> = ({ name, className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {ICONS[name]}
  </svg>
);

export const Card: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <section className={`bg-white border border-gray-200 rounded-[20px] p-5 ${className}`}>{children}</section>
);

export const Pill: React.FC<{ tone: Tone; children: React.ReactNode }> = ({ tone, children }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>
    {children}
  </span>
);

export const Avatar: React.FC<{ tone?: Tone; children: React.ReactNode }> = ({ tone = 'green', children }) => (
  <div
    className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-xs font-bold ${AVATAR_TONES[tone]}`}
  >
    {children}
  </div>
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md';
  icon?: IconName;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  children,
  ...rest
}) => {
  const base = 'inline-flex items-center gap-2 rounded-xl font-semibold transition-colors whitespace-nowrap';
  const sizes = size === 'sm' ? 'px-3 py-2 text-[13px]' : 'px-[18px] py-3 text-[15px]';
  const variants =
    variant === 'primary'
      ? 'bg-green-600 text-white hover:bg-green-700'
      : 'bg-white text-gray-900 border border-gray-200 hover:bg-gray-50';
  const iconColor = variant === 'primary' ? '' : 'text-green-600';

  return (
    <button type="button" className={`${base} ${sizes} ${variants} ${className}`} {...rest}>
      {icon && <Icon name={icon} className={`${size === 'sm' ? 'w-3.5 h-3.5' : 'w-[18px] h-[18px]'} ${iconColor}`} />}
      {children}
    </button>
  );
};

export const LinkArrow: React.FC<{ children: React.ReactNode; onClick?: () => void }> = ({ children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-600 hover:text-green-700 whitespace-nowrap"
  >
    {children}
    <Icon name="arrow" className="w-3.5 h-3.5" />
  </button>
);

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex gap-1 rounded-[10px] bg-gray-100 p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
              active ? 'bg-white text-green-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export const SectionTitle: React.FC<{ title: React.ReactNode; subtitle?: string; right?: React.ReactNode }> = ({
  title,
  subtitle,
  right,
}) => (
  <div className="flex items-center justify-between gap-4 flex-wrap">
    <div>
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      {subtitle && <p className="text-[13px] text-gray-500 mt-1">{subtitle}</p>}
    </div>
    {right}
  </div>
);
