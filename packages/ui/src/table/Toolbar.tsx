import { useEffect, useState, type ReactNode } from 'react';

export type Tool = 'move' | 'point' | 'ruler';

const icon = (children: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

const TOOLS: { id: Tool; key: string; title: string; icon: ReactNode }[] = [
  {
    id: 'move',
    key: 'v',
    title: 'Mover (V)',
    icon: icon(<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />),
  },
  {
    id: 'point',
    key: 'p',
    title: 'Apontar e laser (P): clique aponta, arraste desenha o laser. Alt+clique aponta em qualquer modo.',
    icon: icon(
      <>
        <circle cx="12" cy="12" r="3" fill="currentColor" />
        <circle cx="12" cy="12" r="8.5" />
      </>,
    ),
  },
  { id: 'ruler', key: 'r', title: 'Régua (R): arraste de uma casa a outra', icon: icon(<path d="M4 20V5l15 15H4zM4 10h2M4 14h2M9 20v-2" />) },
];

/** Barra recolhível sobre o mapa. Atalhos: V, P, R; Esc volta a mover. */
export function Toolbar({ tool, onTool }: { tool: Tool; onTool(tool: Tool): void }) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (e.key === 'Escape') return onTool('move');
      const found = TOOLS.find((t) => t.key === e.key.toLowerCase());
      if (found) onTool(found.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onTool]);

  return (
    <div className="map-toolbar" role="toolbar" aria-label="Ferramentas do mapa" aria-orientation="vertical">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} title={open ? 'Recolher ferramentas' : 'Mostrar ferramentas'}>
        {icon(<path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />)}
      </button>
      {(open ? TOOLS : TOOLS.filter((t) => t.id === tool)).map((t) => (
        <button
          key={t.id}
          type="button"
          className={t.id === tool ? 'active' : ''}
          aria-pressed={t.id === tool}
          aria-label={t.title}
          title={t.title}
          onClick={() => onTool(t.id)}
        >
          {t.icon}
        </button>
      ))}
    </div>
  );
}
