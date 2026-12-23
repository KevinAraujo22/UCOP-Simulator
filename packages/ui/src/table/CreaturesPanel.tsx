import { useMemo, useState, type DragEvent, type FormEvent } from 'react';
import { THREATS, type CreatureSheetData, type Sheet } from '@ucop/shared';
import { useAssetUrl } from '@client/asset';
import { useGame } from '@client/game';
import { unwrap } from '@client/socket';
import { SHEET_DRAG_TYPE, THREAT_DRAG_TYPE } from './Board';
import './creatures.css';

const FILTERS = ['Todos', 'Sangue', 'Morte', 'Conhecimento', 'Energia', 'Pessoa', 'Animal'] as const;

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Emblemas próprios (um por tipo), usados enquanto a criatura não tem imagem. */
const EMBLEMS: Record<string, string> = {
  sangue: 'M32 8C32 8 14 30 14 42a18 18 0 0 0 36 0C50 30 32 8 32 8Z M24 42a8 8 0 0 0 8 8',
  morte: 'M32 32c0-5 8-5 8 0 0 10-16 10-16 0 0-15 24-15 24 0 0 20-32 20-32 0 0-25 40-25 40 0',
  conhecimento: 'M6 32s10-16 26-16 26 16 26 16-10 16-26 16S6 32 6 32Z M32 24a8 8 0 1 0 .1 0 M32 4v6 M32 54v6',
  energia: 'M38 6 16 36h13l-5 22 24-32H34Z',
  pessoa: 'M32 10a11 11 0 1 0 .1 0 M12 56c0-14 9-22 20-22s20 8 20 22',
  animal: 'M32 34c-9 0-15 8-15 15 0 9 9 5 15 5s15 4 15-5c0-7-6-15-15-15Z M14 24a5 6 0 1 0 .1 0 M25 12a5 6 0 1 0 .1 0 M39 12a5 6 0 1 0 .1 0 M50 24a5 6 0 1 0 .1 0',
  outro: 'M32 8a20 20 0 0 0-12 36v10h24V44A20 20 0 0 0 32 8Z M24 28a3 3 0 1 0 .1 0 M40 28a3 3 0 1 0 .1 0 M28 54v-6 M36 54v-6',
};

const toneOf = (element: string, type: string) => {
  const key = plain(element || type).split(/[ /]/)[0];
  return key in EMBLEMS ? key : 'outro';
};

interface CardProps {
  name: string;
  vd: number;
  kind: string;
  tone: string;
  portrait?: string | null;
  title: string;
  onOpen(): void;
  onDragStart(e: DragEvent): void;
}

function CreatureCard({ name, vd, kind, tone, portrait, title, onOpen, onDragStart }: CardProps) {
  const src = useAssetUrl(portrait);
  return (
    <li className={`creature-card tone-${tone}`} draggable onDragStart={onDragStart} title={title}>
      <div className="creature-art">
        {src ? (
          <img src={src} alt="" draggable={false} />
        ) : (
          <svg viewBox="0 0 64 64" aria-hidden>
            <path d={EMBLEMS[tone]} />
          </svg>
        )}
      </div>
      <div className="creature-info">
        <strong>{name}</strong>
        <span className="creature-vd">VD: {vd}</span>
        <span>{kind}</span>
      </div>
      <button type="button" className="creature-open" onClick={onOpen}>
        Ficha
      </button>
    </li>
  );
}

/** Aba "Criaturas" do mestre: as da mesa e o bestiário dos livros. */
export function CreaturesPanel({ onAdd }: { onAdd(threatId: string): void }) {
  const { socket, sheets, flash, openSheet } = useGame();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Todos');
  const [name, setName] = useState('');
  const mine = sheets.filter((s) => s.system === 'creature');
  const data = (s: Sheet) => s.data as CreatureSheetData;

  const list = useMemo(() => {
    const q = plain(query.trim());
    return THREATS.filter(
      (t) =>
        (!q || plain(t.name).includes(q) || String(t.vd) === q) &&
        (filter === 'Todos' || t.type === filter || t.elements.includes(filter)),
    );
  }, [query, filter]);

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    void socket
      .emitWithAck('sheet:create', { name, creature: true })
      .then((res) => {
        setName('');
        openSheet(unwrap(res).id);
      })
      .catch((err: Error) => flash(err.message));
  };

  const drag = (type: string, value: string) => (e: DragEvent) => {
    e.dataTransfer.setData(type, value);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div className="panel creatures-panel">
      <section>
        <h3>Na mesa</h3>
        {mine.length === 0 && <p className="muted small">Nenhuma criatura ainda. Arraste uma do bestiário para o mapa.</p>}
        <ul className="plain creature-list">
          {mine.map((s) => (
            <CreatureCard
              key={s.id}
              name={s.name}
              vd={data(s).vd}
              kind={data(s).size || 'Criatura'}
              tone={toneOf(data(s).element, data(s).size)}
              portrait={data(s).portrait}
              title="Arraste para o mapa para pôr ou mover o token"
              onOpen={() => openSheet(s.id)}
              onDragStart={drag(SHEET_DRAG_TYPE, s.id)}
            />
          ))}
        </ul>
        <form className="stack compact" onSubmit={onCreate}>
          <input placeholder="Nome da criatura" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
          <button className="primary">Nova criatura</button>
        </form>
      </section>

      <section>
        <h3>Bestiário ({list.length})</h3>
        <div className="stack compact">
          <input type="search" placeholder="Buscar por nome ou VD" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filtrar por elemento ou tipo">
            {FILTERS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
        <p className="muted tiny">Arraste para o mapa: cada vez cria uma cópia com PV próprio, oculta dos jogadores.</p>
        <ul className="plain creature-list">
          {list.map((t) => {
            const copy = mine.find((s) => data(s).threatId === t.id);
            return (
              <CreatureCard
                key={t.id}
                name={t.name}
                vd={t.vd}
                kind={`${t.type} - ${t.size}`}
                tone={toneOf(t.elements[0] ?? '', t.type)}
                portrait={mine.map(data).find((d) => d.threatId === t.id && d.portrait)?.portrait}
                title={t.source}
                onOpen={() => (copy ? openSheet(copy.id) : onAdd(t.id))}
                onDragStart={drag(THREAT_DRAG_TYPE, t.id)}
              />
            );
          })}
        </ul>
        {list.length === 0 && <p className="empty-state">Nada encontrado</p>}
      </section>
    </div>
  );
}
