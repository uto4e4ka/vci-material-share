import type { MouseEvent } from 'react';

// Leaflet фокусирует контейнер при mousedown. В прокручиваемой панели это
// сдвигает карту до mouseup, и клик по метке попадает в другое место.
export function focusMap(event: MouseEvent<HTMLElement>) {
  event.currentTarget.querySelector<HTMLElement>('.leaflet-container')?.focus({ preventScroll: true });
}
