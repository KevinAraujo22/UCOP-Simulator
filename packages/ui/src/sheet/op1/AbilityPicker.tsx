import { useMemo, useState, type ReactNode } from 'react';
import { OP1_CLASS_POWERS, OP1_CLASSES, OP1_PARANORMAL_POWERS, OP1_TRAILS, type CatalogAbility } from '@ucop/shared';
import { matches } from '../common';

type Source = 'todos' | 'base' | 'sah' | 'as';
const SOURCES: { id: Source; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'base', label: 'Livro base' },
  { id: 'sah', label: 'SAH' },
  { id: 'as', label: 'AS' },
];
const sourceOf = (page: string): Source => (/^Sobreviv/i.test(page) ? 'sah' : /^Arquivos/i.test(page) ? 'as' : 'base');
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type ClassId = keyof typeof OP1_CLASSES;
const CLASS_IDS = Object.keys(OP1_CLASSES) as ClassId[];
const classOf = (group: string | undefined): ClassId | undefined =>
  CLASS_IDS.find((id) => norm(id) === norm(group ?? '') || norm(OP1_CLASSES[id].name) === norm(group ?? ''));

/** Bloco que abre e fecha; abre sozinho durante uma busca. */
function Section({ title, count, level, defaultOpen, forceOpen, children }: { title: string; count: number; level: 1 | 2 | 3; defaultOpen?: boolean; forceOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const shown = open || forceOpen;
  return (
    <section className={`ab-sec lvl${level}`}>
      <button type="button" className="ab-sec-head" aria-expanded={shown} onClick={() => setOpen(!shown)}>
        <span className="ab-caret">{shown ? '▾' : '▸'}</span>
        <span className="grow">{title}</span>
        <span className="muted small">{count}</span>
      </button>
      {shown && <div className="ab-sec-body">{children}</div>}
    </section>
  );
}

/** Escolha de poderes e habilidades: por classe (poderes e trilhas) e por livro. */
export function AbilityPicker({ taken, initialClass, onPick, onClose }: { taken: Set<string>; initialClass: string; onPick(id: string): void; onClose(): void }) {
  const [source, setSource] = useState<Source>('todos');
  const [filter, setFilter] = useState('');
  const searching = filter.trim().length > 0;

  const model = useMemo(() => {
    const ok = (a: CatalogAbility, extra = '') => (source === 'todos' || sourceOf(a.page) === source) && matches(filter, a.name, a.summary, extra);
    const classes = CLASS_IDS.map((id) => {
      const powers = OP1_CLASS_POWERS.filter((p) => classOf(p.group) === id && ok(p));
      const trails = OP1_TRAILS.filter((t) => t.classId === id)
        .map((t) => ({ trail: t, abilities: t.abilities.filter((a) => ok(a, t.name)).sort((a, b) => (a.nex ?? 0) - (b.nex ?? 0)) }))
        .filter((t) => t.abilities.length > 0);
      return { id, powers, trails };
    });
    const general = OP1_CLASS_POWERS.filter((p) => !classOf(p.group) && ok(p));
    const elements = new Map<string, CatalogAbility[]>();
    for (const p of OP1_PARANORMAL_POWERS.filter((x) => ok(x))) elements.set(p.group ?? 'Outros', [...(elements.get(p.group ?? 'Outros') ?? []), p]);
    return { classes, general, elements };
  }, [source, filter]);

  const row = (a: CatalogAbility, note?: string) => (
    <li key={a.id}>
      <div className="grow">
        <div className="row">
          <strong>{a.name}</strong>
          <span className="muted small">{[note, a.cost, a.prereq && `Pré-req.: ${a.prereq}`].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="small">{a.summary}</div>
        <div className="muted tiny">{a.page}</div>
      </div>
      <button type="button" className={taken.has(a.id) ? 'small' : 'small primary'} onClick={() => onPick(a.id)}>
        {taken.has(a.id) ? 'Adicionar de novo' : 'Adicionar'}
      </button>
    </li>
  );

  const nothing = model.classes.every((c) => !c.powers.length && !c.trails.length) && !model.general.length && model.elements.size === 0;

  return (
    <div className="picker-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="picker" role="dialog" aria-label="Poderes e habilidades">
        <div className="row">
          <h3 className="grow">Poderes e habilidades</h3>
          <button type="button" className="small" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        <div className="chips" role="group" aria-label="Origem do conteúdo">
          {SOURCES.map((s) => (
            <button key={s.id} type="button" className={source === s.id ? 'active' : ''} onClick={() => setSource(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <input className="txt" autoFocus value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar pelo nome ou efeito" />
        <div className="ab-scroll">
          {nothing && <p className="muted small">Nada encontrado.</p>}
          {model.classes.map((c) => {
            const total = c.powers.length + c.trails.reduce((n, t) => n + t.abilities.length, 0);
            if (!total) return null;
            return (
              <Section key={c.id} level={1} title={OP1_CLASSES[c.id].name} count={total} defaultOpen={c.id === initialClass} forceOpen={searching}>
                {c.powers.length > 0 && (
                  <Section level={2} title={`Poderes de ${OP1_CLASSES[c.id].name.toLowerCase()}`} count={c.powers.length} defaultOpen forceOpen={searching}>
                    <ul className="ab-rows">{c.powers.map((p) => row(p))}</ul>
                  </Section>
                )}
                {c.trails.length > 0 && (
                  <Section level={2} title="Trilhas" count={c.trails.length} forceOpen={searching}>
                    {c.trails.map(({ trail, abilities }) => (
                      <Section key={trail.id} level={3} title={trail.name} count={abilities.length} forceOpen={searching}>
                        <p className="muted tiny">{trail.page}</p>
                        <ul className="ab-rows">{abilities.map((a) => row(a, a.nex ? `NEX ${a.nex}%` : undefined))}</ul>
                      </Section>
                    ))}
                  </Section>
                )}
              </Section>
            );
          })}
          {model.general.length > 0 && (
            <Section level={1} title="Poderes gerais" count={model.general.length} forceOpen={searching}>
              <ul className="ab-rows">{model.general.map((p) => row(p))}</ul>
            </Section>
          )}
          {model.elements.size > 0 && (
            <Section level={1} title="Poderes paranormais" count={[...model.elements.values()].reduce((n, l) => n + l.length, 0)} forceOpen={searching}>
              {[...model.elements].map(([el, list]) => (
                <Section key={el} level={2} title={el} count={list.length} forceOpen={searching}>
                  <ul className="ab-rows">{list.map((p) => row(p))}</ul>
                </Section>
              ))}
            </Section>
          )}
        </div>
        <p className="muted tiny">
          Resumos não oficiais escritos para o UCOP; o texto completo está no livro indicado. Você pode completar a descrição na sua ficha.
        </p>
      </div>
    </div>
  );
}
