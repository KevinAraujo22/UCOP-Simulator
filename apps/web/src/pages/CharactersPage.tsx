import { useState, type FormEvent } from 'react';
import { OP1_CLASSES, type Op1SheetData, type Sheet } from '@ucop/shared';
import { useAssetUrl } from '@client/asset';
import { DiceOverlay } from '@ui/dice/Rolls';
import { SheetWindow } from '@ui/sheet/SheetWindow';
import { GameContext } from '@client/game';
import { useOfflineGame } from '@client/offline/useOfflineGame';

type System = 'op1' | 'op2';
const SYSTEMS: { id: System; name: string; text: string }[] = [
  { id: 'op1', name: 'Ordem 1', text: 'Passo a passo de criação: atributos, origem e classe.' },
  { id: 'op2', name: 'Ordem 2', text: 'Ficha do playtest, com dados por atributo e perícia.' },
];

/** Aba Personagens: cria e joga com fichas guardadas neste navegador, sem precisar de mesa. */
export function CharactersPage() {
  const { table, snap, ctx, flash, notice, openSheet: open, setOpenId } = useOfflineGame();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [system, setSystem] = useState<System>('op1');

  const create = (e: FormEvent) => {
    e.preventDefault();
    try {
      const sheet = table.createSheet({ name }, system);
      setName('');
      setCreating(false);
      setOpenId(sheet.id);
    } catch (err) {
      flash(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <GameContext.Provider value={ctx}>
      {open ? (
        <div className="site-sheet">
          <SheetWindow key={open.id} sheet={open} onClose={() => setOpenId(null)} />
        </div>
      ) : (
        <div className="screen">
          <header className="screen-head">
            <p className="term">&gt; selecione seu agente</p>
            <h1>Personagens</h1>
            <div className="screen-status">
              <span className="muted">Salvos neste navegador.</span>
            </div>
          </header>

          <ul className="slots">
            {snap.sheets.map((s, i) => (
              <li key={s.id}>
                <CharacterSlot sheet={s} index={i} onOpen={() => setOpenId(s.id)} />
              </li>
            ))}
            <li>
              <button type="button" className="slot empty" onClick={() => setCreating(true)} aria-expanded={creating}>
                <span className="slot-plus">+</span>
                <span>Novo personagem</span>
              </button>
            </li>
          </ul>

          {creating && (
            <form className="panel-box stack" onSubmit={create}>
              <div className="cartridges" role="radiogroup" aria-label="Sistema">
                {SYSTEMS.map((s) => (
                  <button key={s.id} type="button" role="radio" aria-checked={system === s.id} className={`cartridge${system === s.id ? ' active' : ''}`} onClick={() => setSystem(s.id)}>
                    <strong>{s.name}</strong>
                    <span>{s.text}</span>
                  </button>
                ))}
              </div>
              <label>
                Nome do personagem
                <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoFocus />
              </label>
              <div className="row">
                <button className="primary">▶ Começar</button>
                <button type="button" onClick={() => setCreating(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      {notice && <div className="toast">{notice}</div>}
      <DiceOverlay rolls={snap.rolls} />
    </GameContext.Provider>
  );
}

function CharacterSlot({ sheet, index, onOpen }: { sheet: Sheet; index: number; onOpen(): void }) {
  const data = sheet.data as Partial<Op1SheetData> & { portrait?: string | null };
  const portrait = useAssetUrl(data.portrait);
  const detail =
    sheet.system === 'op2'
      ? 'Ordem 2 · playtest'
      : data.creating
        ? 'Criação em andamento'
        : `${OP1_CLASSES[data.classId ?? 'combatente'].name} · ${data.classId === 'sobrevivente' ? `${data.stage}º estágio` : `NEX ${data.nex}%`}`;
  return (
    <button type="button" className="slot" onClick={onOpen}>
      <span className="slot-label">slot {String(index + 1).padStart(2, '0')}</span>
      {portrait ? <img src={portrait} alt="" /> : <span className="slot-avatar">{sheet.name.slice(0, 1).toUpperCase()}</span>}
      <strong>{sheet.name}</strong>
      <span className="muted small">{detail}</span>
    </button>
  );
}
