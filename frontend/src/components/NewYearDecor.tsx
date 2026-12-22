import type { CSSProperties } from 'react';
import './NewYearDecor.css';

const lights = Array.from({ length: 48 }, (_, index) => ({
  left: `${((index + 0.5) / 48) * 100}%`,
  animationDelay: `-${(index * 0.83) % 4}s`,
}));

const flakes = Array.from({ length: 22 }, (_, index) => ({
  left: `${((index + 0.5) / 22) * 100}%`,
  width: `${3 + (index % 4)}px`,
  animationDuration: `${15 + (index * 7) % 13}s`,
  animationDelay: `-${(index * 11) % 23}s`,
  '--snow-drift': `${(index % 5 - 2) * 12}px`,
}) satisfies CSSProperties & { '--snow-drift': string });

export function NewYearDecor() {
  return (
    <>
      <div aria-hidden="true" className="new-year-garland pointer-events-none fixed inset-x-0 top-0 z-[61] h-3 md:z-50">
        {lights.map((style) => <span key={style.left} style={style} />)}
      </div>
      <div aria-hidden="true" className="new-year-snow pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {flakes.map((style) => <span key={style.left} style={style} />)}
      </div>
    </>
  );
}
