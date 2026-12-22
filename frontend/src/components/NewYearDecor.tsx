import { useId, type CSSProperties } from 'react';
import './NewYearDecor.css';

const bulbColors = ['#FBBF24', '#EF4444', '#22C55E', '#38BDF8'];
const lights = Array.from({ length: 4 }, (_, index) => {
  const position = (index + 0.5) / 4;

  return {
    left: `${position * 100}%`,
    top: `${2 + 40 * position * (1 - position)}px`,
    '--bulb-color': bulbColors[index],
  };
});

const flakes = Array.from({ length: 26 }, (_, index) => ({
  left: `${((index + 0.5) / 26) * 100}%`,
  width: `${10 + (index * 7) % 11}px`,
  opacity: (28 + (index * 13) % 48) / 100,
  animationDuration: `${14 + (index * 7) % 17}s, ${6 + index % 5}s`,
  animationDelay: `-${(index * 11) % 29}s`,
  '--snow-drift': `${(index % 2 ? -1 : 1) * (12 + index % 5 * 6)}px`,
}));

export function Snowflake({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" className={className} style={style} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {[0, 60, 120].map((angle) => (
        <path key={angle} transform={`rotate(${angle} 12 12)`} d="M12 2.5v19M9 5l3 3 3-3M9 19l3-3 3 3" />
      ))}
    </svg>
  );
}

export function SantaHat() {
  const id = useId();

  return (
    <svg aria-hidden="true" className="new-year-hat" viewBox="0 0 48 36">
      <defs>
        <linearGradient id={`${id}-felt`} x2="0.85" y2="1">
          <stop stopColor="#DC2626" />
          <stop offset="1" stopColor="#991B1B" />
        </linearGradient>
        <radialGradient id={`${id}-fur`} cx=".36" cy=".2" r=".86">
          <stop offset=".35" stopColor="#fff" />
          <stop offset="1" stopColor="#e2e8f0" />
        </radialGradient>
      </defs>
      <path d="M6 27C8 16 15 6 24 4c8-2 14 4 17 12l-6 4c-2-4-4-6-7-7l5 14Z"
        fill={`url(#${id}-felt)`} />
      <path d="M10 24c6-2 15-2 22 0a4 4 0 0 1-1 8c-7-1-14-1-21 0a4 4 0 0 1 0-8Z"
        fill={`url(#${id}-fur)`} />
      <circle cx="40" cy="19" r="5.5" fill={`url(#${id}-fur)`} />
    </svg>
  );
}

export function NewYearDecor() {
  return (
    <>
      <div aria-hidden="true" className="new-year-garland pointer-events-none fixed inset-x-0 top-0 z-[61] md:z-50">
        {Array.from({ length: 10 }, (_, section) => (
          <div className="new-year-garland-section" key={section}>
            <svg viewBox="0 0 100 16" preserveAspectRatio="none">
              <path d="M0 2 Q50 22 100 2" vectorEffect="non-scaling-stroke" />
            </svg>
            {lights.map((style, index) => (
              <span className="new-year-bulb" key={style.left} style={{
                ...style,
                animationDelay: `-${((section * 4 + index) * 1.1) % 5}s`,
              } as CSSProperties} />
            ))}
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="new-year-snow pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {flakes.map((style) => <Snowflake key={style.left} style={style} />)}
      </div>
    </>
  );
}
