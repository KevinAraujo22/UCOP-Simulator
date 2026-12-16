import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LicenseSeal } from '@ui/common/LicenseSeal';
import { PixelIcon } from './PixelIcon';

const TABS = [
  { to: '/jogar', label: 'Jogar', icon: 'swords' },
  { to: '/personagens', label: 'Personagens', icon: 'agent' },
] as const;

const CRT_KEY = 'ucop.site.crt';

/** Moldura do site: barra lateral de abas (Q/E trocam, como os botões de um controle) e o cenário. */
export function Shell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [crt, setCrt] = useState(() => localStorage.getItem(CRT_KEY) !== 'off');
  const current = TABS.findIndex((t) => pathname.startsWith(t.to));

  const cycle = (step: number) => {
    const next = (Math.max(current, 0) + step + TABS.length) % TABS.length;
    navigate(TABS[next].to);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key.toLowerCase() === 'q') cycle(-1);
      if (e.key.toLowerCase() === 'e') cycle(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggleCrt = () => {
    localStorage.setItem(CRT_KEY, crt ? 'off' : 'on');
    setCrt(!crt);
  };

  return (
    <div className="site">
      <div className="scene" aria-hidden>
        <div className="scene-sun" />
        <div className="scene-grid" />
      </div>

      <nav className="rail" aria-label="Menu principal">
        <span className="rail-brand" title="UCOP">
          <img src="/ucop-logo.svg" alt="" width="60" height="60" />
          <b>UCOP</b>
        </span>
        <button type="button" className="keycap" onClick={() => cycle(-1)} title="Aba anterior (tecla Q)">
          Q
        </button>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} className={({ isActive }) => `rail-tab${isActive ? ' active' : ''}`}>
            <PixelIcon name={t.icon} size={28} />
            <span>{t.label}</span>
          </NavLink>
        ))}
        <button type="button" className="keycap" onClick={() => cycle(1)} title="Próxima aba (tecla E)">
          E
        </button>
        <span className="rail-gap" />
        <button type="button" className={`crt-toggle${crt ? ' on' : ''}`} onClick={toggleCrt} aria-pressed={crt} title="Efeito de monitor antigo">
          CRT
        </button>
      </nav>

      <main className="site-main">
        <Outlet />
        {/* A tela de entrada já traz o selo. */}
        {pathname !== '/entrar' && (
          <footer className="site-footer">
            <LicenseSeal />
          </footer>
        )}
      </main>
      {crt && <div className="crt" aria-hidden />}
    </div>
  );
}
