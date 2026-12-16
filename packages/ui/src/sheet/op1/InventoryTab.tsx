import { useState } from 'react';
import { findItem, findMod, OP1_ITEM_KINDS, OP1_ITEMS, OP1_PATENTS, op1Derive, op1ItemFinal, stepRange, type Op1Attack, type Op1Item, type Op1ItemKind, type Op1SheetData } from '@ucop/shared';
import { CatalogPicker } from '../CatalogPicker';
import { Area, Collapsible, matches, newId, Num, Txt } from '../common';
import { SetInFn, RemoveButton } from './shared';
import { ItemMods } from './ItemMods';

// ---------------------------------------------------------------------------
// Inventário
// ---------------------------------------------------------------------------
export function InventoryTab({
  data,
  setIn,
  derived,
  onAttack,
}: {
  data: Op1SheetData;
  setIn: SetInFn;
  derived: ReturnType<typeof op1Derive>;
  onAttack(attack: Op1Attack): void;
}) {
  const [filter, setFilter] = useState('');
  const [picker, setPicker] = useState<Op1ItemKind | null>(null);
  const items = data.inventory.items;
  const setItems = (next: Op1Item[]) => setIn('inventory', { items: next });
  const update = (id: string, patch: Partial<Op1Item>) => setItems(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const blank = (kind: Op1ItemKind): Op1Item => ({
    id: newId(),
    name: OP1_ITEM_KINDS.find((k) => k.id === kind)!.label,
    kind,
    category: kind === 'amaldicoado' ? 2 : 0,
    spaces: 1,
    details: '',
    damage: '',
    critical: '',
    damageType: '',
    defense: 0,
    description: '',
    ref: '',
    equipped: true,
    mods: [],
  });
  const limits = derived.patent.limits;
  const kindLabel = (k: string) => OP1_ITEM_KINDS.find((x) => x.id === k)?.label ?? k;

  return (
    <div className="stack">
      <input className="txt" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar itens" />
      <div className="inv-grid">
        <span>Pontos de prestígio</span>
        <Num value={data.inventory.prestige} min={0} max={99999} onChange={(v) => setIn('inventory', { prestige: v })} />
        <span>Patente</span>
        <strong className="box">{derived.patent.name}</strong>
        <span>Limite de itens</span>
        <div className="cat-row">
          {limits.map((l, i) => (
            <span key={i} className="box" title={`Categoria ${['I', 'II', 'III', 'IV'][i]}`}>
              {l}
            </span>
          ))}
        </div>
        <span>No inventário</span>
        <div className="cat-row">
          {derived.itemsByCategory.map((n, i) => (
            <span key={i} className={`box ${n > limits[i] ? 'over' : ''}`} title={`Categoria ${['I', 'II', 'III', 'IV'][i]}`}>
              {n}
            </span>
          ))}
        </div>
        <span>Limite de crédito</span>
        <strong className="box">{derived.patent.credit}</strong>
        <span>Carga</span>
        <div className="cat-row">
          <span className={`box ${derived.overloaded ? 'over' : ''}`} title="Espaços usados">
            {derived.loadUsed}
          </span>
          <span className="box" title="Carga máxima (sem penalidade)">
            {derived.loadMax}
          </span>
          <span className="box" title="Máximo absoluto (sobrecarregado)">
            {derived.loadMax * 2}
          </span>
        </div>
      </div>
      <div className="row wrap">
        <span className="muted small">Do livro</span>
        {OP1_ITEM_KINDS.map((k) => (
          <button key={k.id} type="button" className="primary small" onClick={() => setPicker(k.id)}>
            {k.label}
          </button>
        ))}
      </div>
      <div className="row wrap">
        <span className="muted small">Novo em branco</span>
        {OP1_ITEM_KINDS.map((k) => (
          <button key={k.id} type="button" className="outline small" onClick={() => setItems([...items, blank(k.id)])}>
            {k.label}
          </button>
        ))}
      </div>
      {items.length === 0 && <p className="empty-state">Inventário vazio</p>}
      {items
        .filter((i) => matches(filter, i.name, i.details, i.description))
        .map((i) => {
          const cat = findItem(i.ref);
          const st = op1ItemFinal(i);
          const modNames = i.mods.map((m) => findMod(m.ref)?.name ?? m.name).filter(Boolean);
          return (
            <Collapsible
              key={i.id}
              title={
                <>
                  {i.name}
                  {st.category > 0 && <span className="cat-tag">{['0', 'I', 'II', 'III', 'IV'][st.category]}</span>}
                </>
              }
              subtitle={
                <>
                  {i.kind === 'arma' ? (
                    <>
                      <span className="accent">Dano:</span> {st.damage || '—'} <span className="accent">Crítico:</span> {st.critical || '—'}
                      {st.attackBonus ? <> <span className="accent">Ataque:</span> +{st.attackBonus}</> : null}
                    </>
                  ) : i.kind === 'protecao' ? (
                    <>
                      <span className="accent">Defesa:</span> +{st.defense} {!i.equipped && <span className="muted">(não equipada)</span>}
                    </>
                  ) : (
                    <span className="muted">{kindLabel(i.kind)}</span>
                  )}
                  {modNames.length > 0 && <span className="mod-list"> · {modNames.join(', ')}</span>}
                </>
              }
              extra={
                i.kind === 'protecao' ? (
                  <label className="check small" title="Proteções equipadas somam na Defesa">
                    <input type="checkbox" checked={i.equipped} onChange={(e) => update(i.id, { equipped: e.target.checked })} /> Equipada
                  </label>
                ) : i.kind === 'arma' ? (
                  <button
                    type="button"
                    className="small"
                    title="Cria um ataque na aba Combate com os dados desta arma"
                    onClick={() =>
                      onAttack({
                        id: newId(),
                        name: i.name,
                        skill: /corpo a corpo/i.test(i.details) ? 'luta' : 'pontaria',
                        attackBonus: 0,
                        damage: st.damage,
                        critical: st.critical,
                        range: stepRange(cat?.range ?? '', st.rangeSteps),
                        damageType: i.damageType,
                        notes: '',
                        itemId: i.id,
                      })
                    }
                  >
                    Usar como ataque
                  </button>
                ) : undefined
              }
            >
              {cat && (
                <div className="catalog-summary">
                  <p>{cat.summary}</p>
                  <p className="muted tiny">Texto completo em {cat.page}</p>
                </div>
              )}
              <ItemMods item={i} onChange={(mods) => update(i.id, { mods })} />
              <div className="edit-grid">
                <label>
                  Nome
                  <Txt value={i.name} onChange={(v) => update(i.id, { name: v })} maxLength={120} />
                </label>
                <label>
                  Tipo
                  <select value={i.kind} onChange={(e) => update(i.id, { kind: e.target.value as Op1ItemKind })}>
                    {OP1_ITEM_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label title="Sem modificações; a categoria final aparece ao lado do nome">
                  Categoria base
                  <select value={i.category} onChange={(e) => update(i.id, { category: Number(e.target.value) })}>
                    {['0', 'I', 'II', 'III', 'IV'].map((c, idx) => (
                      <option key={c} value={idx}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {i.mods.length ? 'Espaços (base)' : 'Espaços'}
                  <Num value={i.spaces} min={0} max={20} onChange={(v) => update(i.id, { spaces: v })} />
                </label>
                <label className="span2">
                  Detalhes
                  <Txt value={i.details} onChange={(v) => update(i.id, { details: v })} placeholder="Ex.: Tática · Corpo a corpo · Duas mãos" maxLength={200} />
                </label>
                {i.kind === 'arma' && (
                  <>
                    <label>
                      Dano
                      <Txt value={i.damage} onChange={(v) => update(i.id, { damage: v })} maxLength={60} />
                    </label>
                    <label>
                      Crítico
                      <Txt value={i.critical} onChange={(v) => update(i.id, { critical: v })} maxLength={20} />
                    </label>
                    <label>
                      Tipo de dano
                      <Txt value={i.damageType} onChange={(v) => update(i.id, { damageType: v })} maxLength={40} />
                    </label>
                  </>
                )}
                {i.kind === 'protecao' && (
                  <label>
                    {i.mods.length ? 'Defesa (base)' : 'Defesa'}
                    <Num value={i.defense} min={0} max={50} onChange={(v) => update(i.id, { defense: v })} />
                  </label>
                )}
              </div>
              <Area value={i.description} onChange={(v) => update(i.id, { description: v })} placeholder="Descrição / anotações" rows={2} />
              <RemoveButton onClick={() => setItems(items.filter((x) => x.id !== i.id))} />
            </Collapsible>
          );
        })}
      <p className="muted tiny">Patentes: {OP1_PATENTS.map((p) => `${p.name} (${p.minPrestige})`).join(' · ')}</p>
      {picker && (
        <CatalogPicker
          title={`Itens · ${kindLabel(picker)}`}
          entries={OP1_ITEMS.filter((it) => it.kind === picker).map((it) => ({
            id: it.id,
            name: it.name,
            group: it.details?.split(' · ')[0] ?? kindLabel(it.kind),
            subtitle: `Categoria ${['0', 'I', 'II', 'III', 'IV'][it.category]} · ${it.spaces} espaço(s)`,
            summary: it.summary,
            page: it.page,
          }))}
          onClose={() => setPicker(null)}
          onPick={(id) => {
            const it = findItem(id)!;
            setItems([
              ...items,
              {
                ...blank(it.kind),
                name: it.name,
                category: it.category,
                spaces: it.spaces,
                details: it.details ?? '',
                damage: it.damage ?? '',
                critical: it.critical ?? '',
                damageType: it.damageType ?? '',
                defense: it.defense ?? 0,
                ref: it.id,
              },
            ]);
            setPicker(null);
          }}
        />
      )}
    </div>
  );
}
