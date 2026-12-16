import { useState } from 'react';
import { findRitual, RITUAL_BASE_COST, type Op1Ritual, type Sheet } from '@ucop/shared';
import { useGame } from '@client/game';
import { Num, Txt } from '../common';

// ---------------------------------------------------------------------------
// Conjurar ritual
// ---------------------------------------------------------------------------
export function CastDialog({
  sheet,
  ritual,
  dt,
  resource,
  limit,
  onClose,
}: {
  sheet: Sheet;
  ritual: Op1Ritual;
  dt: number;
  resource: { label: string; current: number };
  limit: number;
  onClose(): void;
}) {
  const { castRitual } = useGame();
  const cat = findRitual(ritual.ref);
  const [form, setForm] = useState<'normal' | 'discente' | 'verdadeiro'>('normal');
  const [adjust, setAdjust] = useState(0);
  const [roll, setRoll] = useState(ritual.roll);
  const [busy, setBusy] = useState(false);
  const extra = form === 'discente' ? (cat?.discente ?? 0) : form === 'verdadeiro' ? (cat?.verdadeiro ?? 0) : 0;
  const cost = Math.max(0, RITUAL_BASE_COST[ritual.circle] + extra + adjust);
  const lacking = cost > resource.current;

  return (
    <div className="picker-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="picker cast-dialog" role="dialog" aria-label={`Conjurar ${ritual.name}`}>
        <div className="row">
          <h3 className="grow">Conjurar {ritual.name}</h3>
          <button type="button" className="small" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        <div className="row wrap small">
          <span className={`element-tag el-${ritual.element.toLowerCase()}`}>
            {ritual.element} {ritual.circle}
          </span>
          {ritual.execution && <span>Execução: {ritual.execution}</span>}
          {ritual.range && <span>· Alcance: {ritual.range}</span>}
          {ritual.resistance && <span>· Resistência: {ritual.resistance}</span>}
          <span>· DT {dt}</span>
        </div>
        <div className="chips">
          <button type="button" className={form === 'normal' ? 'active' : ''} onClick={() => setForm('normal')}>
            Normal ({RITUAL_BASE_COST[ritual.circle]} {resource.label})
          </button>
          {cat?.discente ? (
            <button type="button" className={form === 'discente' ? 'active' : ''} onClick={() => setForm('discente')}>
              Discente (+{cat.discente})
            </button>
          ) : null}
          {cat?.verdadeiro ? (
            <button type="button" className={form === 'verdadeiro' ? 'active' : ''} onClick={() => setForm('verdadeiro')}>
              Verdadeiro (+{cat.verdadeiro})
            </button>
          ) : null}
        </div>
        <div className="edit-grid two">
          <label>
            Ajuste no custo
            <Num value={adjust} min={-20} max={20} onChange={setAdjust} title="Poderes que reduzem ou aumentam o custo" />
          </label>
          <label>
            Rolagem do efeito (opcional)
            <Txt value={roll} onChange={setRoll} placeholder="ex.: 3d8+3" className="mono" maxLength={100} />
          </label>
        </div>
        <div className={`cast-cost ${lacking ? 'over' : ''}`}>
          Custo: <strong>
            {cost} {resource.label}
          </strong>{' '}
          · você tem {resource.current}
          {cost > limit && <span className="warn"> · acima do seu limite por turno ({limit})</span>}
        </div>
        <button
          type="button"
          className="primary"
          disabled={busy || lacking}
          onClick={() => {
            setBusy(true);
            void castRitual({ sheetId: sheet.id, ritualId: ritual.id, form, adjust, roll: roll.trim() || undefined })
              .then((res) => {
                if (res) onClose();
              })
              .finally(() => setBusy(false));
          }}
        >
          {lacking ? `${resource.label} insuficientes` : 'Conjurar e enviar à mesa'}
        </button>
      </div>
    </div>
  );
}
