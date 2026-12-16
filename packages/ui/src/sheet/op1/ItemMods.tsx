import { useState } from 'react';
import { findMod, OP1_MODS, op1ItemFinal, itemModTargets, modFits, type Op1Item, type Op1ItemMod } from '@ucop/shared';
import { CatalogPicker } from '../CatalogPicker';
import { newId } from '../common';

// ---------------------------------------------------------------------------
// Modificações e maldições de um item
// ---------------------------------------------------------------------------
const CAT_LABELS = ['0', 'I', 'II', 'III', 'IV'];

export function ItemMods({ item, onChange }: { item: Op1Item; onChange(mods: Op1ItemMod[]): void }) {
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState('');
  const targets = itemModTargets(item);
  if (!targets.length) return null;
  const st = op1ItemFinal(item);
  const taken = new Set(item.mods.map((m) => m.ref).filter(Boolean));
  const available = OP1_MODS.filter((m) => modFits(m, targets));
  const add = (mod: Op1ItemMod) => onChange([...item.mods, mod]);

  return (
    <div className="item-mods">
      <div className="row">
        <strong className="grow">Modificações</strong>
        <span className="muted small" title="Cada modificação sobe I; a primeira maldição sobe II e as seguintes, I">
          Categoria {CAT_LABELS[item.category]} → <strong>{CAT_LABELS[st.category]}</strong>
          {item.spaces !== st.spaces && ` · ${st.spaces} espaço(s)`}
        </span>
      </div>
      {item.mods.length === 0 && <p className="muted small">Nenhuma modificação.</p>}
      <ul className="plain mod-chips">
        {item.mods.map((m) => {
          const def = findMod(m.ref);
          return (
            <li key={m.id} className={def?.element ? `mod-chip curse curse-${def.element.toLowerCase()}` : 'mod-chip'}>
              <div className="grow">
                <strong>{def?.name ?? m.name}</strong>
                {def?.element && <span className="tiny"> · maldição de {def.element}</span>}
                <div className="small">{def?.summary ?? 'Modificação personalizada.'}</div>
                {def && <div className="muted tiny">{def.page}</div>}
              </div>
              <button type="button" className="small" aria-label={`Remover ${def?.name ?? m.name}`} onClick={() => onChange(item.mods.filter((x) => x.id !== m.id))}>
                ✕
              </button>
            </li>
          );
        })}
      </ul>
      <div className="row wrap">
        <button type="button" className="primary small" onClick={() => setPicking(true)}>
          Adicionar modificação
        </button>
        <input
          className="txt grow"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Ou digite uma personalizada"
          maxLength={80}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && custom.trim()) {
              e.preventDefault();
              add({ id: newId(), ref: '', name: custom.trim(), note: '' });
              setCustom('');
            }
          }}
        />
        <button
          type="button"
          className="outline small"
          disabled={!custom.trim()}
          onClick={() => {
            add({ id: newId(), ref: '', name: custom.trim(), note: '' });
            setCustom('');
          }}
        >
          Criar
        </button>
      </div>
      {picking && (
        <CatalogPicker
          title={`Modificações · ${item.name}`}
          entries={available.filter((m) => !taken.has(m.id)).map((m) => ({
            id: m.id,
            name: m.name,
            group: m.element ? `Maldição · ${m.element}` : 'Modificação',
            subtitle: m.targets.map((t) => MOD_TARGET_SHORT[t]).join(' / '),
            summary: m.summary,
            page: m.page,
          }))}
          onClose={() => setPicking(false)}
          onPick={(id) => {
            const m = findMod(id)!;
            add({ id: newId(), ref: m.id, name: m.name, note: '' });
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

const MOD_TARGET_SHORT: Record<string, string> = {
  cac: 'corpo a corpo/disparo',
  fogo: 'fogo',
  arma: 'armas',
  municao: 'munição',
  protecao: 'proteções',
  'protecao-leve': 'proteção leve',
  'protecao-pesada': 'proteção pesada',
  acessorio: 'acessórios',
  granada: 'granadas',
  medicamento: 'medicamentos',
};
