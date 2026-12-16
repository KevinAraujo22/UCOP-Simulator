import { useEffect, useState, type KeyboardEvent, type PointerEvent } from 'react';

const KEY = 'ucop.sidebarWidth';
const MIN = 280;
const DEFAULT = 360;
const clamp = (w: number) => Math.round(Math.max(MIN, Math.min(w, Math.max(MIN, window.innerWidth * 0.6))));

/** Menu lateral redimensionável: arraste a borda (ou use as setas); duplo clique volta ao padrão. */
export function useSidebarWidth() {
  const [width, setWidth] = useState(() => clamp(Number(localStorage.getItem(KEY)) || DEFAULT));
  useEffect(() => localStorage.setItem(KEY, String(width)), [width]);

  const handle = (
    <div
      className="side-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura do menu"
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) setWidth(clamp(window.innerWidth - e.clientX));
      }}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft') setWidth((w) => clamp(w + 20));
        if (e.key === 'ArrowRight') setWidth((w) => clamp(w - 20));
      }}
      onDoubleClick={() => setWidth(DEFAULT)}
    />
  );
  return { width, handle };
}
