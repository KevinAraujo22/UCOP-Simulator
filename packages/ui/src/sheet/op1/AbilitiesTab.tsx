import { useState, type ReactNode } from 'react';
import { describeEffects, findAbility, findOrigin, findTrail, OP1_CLASS_POWERS, OP1_CLASSES, OP1_PARANORMAL_POWERS, op1ClassFeatures, op1Derive, type CatalogAbility, type Op1SheetData, type SheetAbility } from '@ucop/shared';
import { CatalogPicker, type PickerEntry } from '../CatalogPicker';
import { Area, Collapsible, matches, newId, Txt } from '../common';
import { RemoveButton } from './shared';

// ---------------------------------------------------------------------------
// Habilidades (Ordem 1): automáticas da classe/origem/trilha + escolhidas
// ---------------------------------------------------------------------------
export function Op1AbilitiesTab({
  data,
  derived,
  onChange,
  costHint,
}: {
  data: Op1SheetData;
  derived: ReturnType<typeof op1Derive>;
  onChange(items: SheetAbility[]): void;
  costHint: string;
}) {
  const [picker, setPicker] = useState(false);
  const cls = OP1_CLASSES[data.classId];
  const level = cls.survivor ? data.stage : data.xpLevel > 0 ? data.xpLevel * 5 : data.nex;
  const origin = findOrigin(data.originId);
  const trail = findTrail(data.trailId);
  const auto: CatalogAbility[] = [
    ...op1ClassFeatures(data.classId, level),
    ...(origin ? [origin.power] : []),
    ...(trail && trail.classId === data.classId ? trail.abilities.filter((a) => (a.nex ?? 0) <= level) : []),
  ];
  const taken = new Set(data.abilities.map((a) => a.ref));
  const entries: PickerEntry[] = [
    ...OP1_CLASS_POWERS.map((p) => ({
      id: p.id,
      name: p.name,
      group: OP1_CLASSES[p.group as Op1SheetData['classId']]?.name ?? p.group ?? '',
      subtitle: [p.cost, p.prereq && `Pré-req.: ${p.prereq}`].filter(Boolean).join(' · '),
      summary: p.summary,
      page: p.page,
      taken: taken.has(p.id),
    })),
    ...OP1_PARANORMAL_POWERS.map((p) => ({
      id: p.id,
      name: p.name,
      group: `Paranormal · ${p.group}`,
      subtitle: [p.cost, p.prereq && `Pré-req.: ${p.prereq}`].filter(Boolean).join(' · '),
      summary: p.summary,
      page: p.page,
      taken: taken.has(p.id),
    })),
  ];

  return (
    <div className="stack">
      <div className="row end">
        <button type="button" className="primary" onClick={() => setPicker(true)}>
          Adicionar do livro
        </button>
      </div>
      {auto.length > 0 && <h5 className="list-title">Recebidas automaticamente</h5>}
      {auto.map((a) => (
        <Collapsible
          key={a.id}
          title={a.cost ? `${a.name} (${a.cost})` : a.name}
          subtitle={<span className="muted">{a.kind === 'origem' ? 'Origem' : a.kind === 'trilha' ? `Trilha · ${a.group} · NEX ${a.nex}%` : 'Classe'}</span>}
          extra={derived.sources.some((s) => s.label === a.name) ? <span className="badge src-auto">automático</span> : undefined}
        >
          <CatalogSummary ability={a} />
        </Collapsible>
      ))}
      <h5 className="list-title">Escolhidas</h5>
      <AbilityList
        items={data.abilities}
        onChange={onChange}
        costHint={costHint}
        renderExtra={(item, update) => {
          const ab = findAbility(item.ref);
          if (!ab) return null;
          const src = derived.sources.find((s) => s.label === ab.name && s.kind === 'habilidade');
          return (
            <>
              <CatalogSummary ability={ab} />
              {ab.kind === 'paranormal' && ab.affinity && (
                <label className="check small">
                  <input type="checkbox" checked={item.affinity} onChange={(e) => update({ affinity: e.target.checked })} /> Tenho afinidade
                  com {ab.group}
                </label>
              )}
              {src && <div className="small accent">Aplicado na ficha: {describeEffects(src.effects)}</div>}
            </>
          );
        }}
        badge={(item) => {
          const ab = findAbility(item.ref);
          return ab?.kind === 'paranormal' ? <span className={`element-tag el-${(ab.group ?? '').toLowerCase()}`}>{ab.group}</span> : null;
        }}
      />
      {picker && (
        <CatalogPicker
          title="Poderes e habilidades"
          entries={entries}
          initialGroup={cls.name}
          onClose={() => setPicker(false)}
          onPick={(id) => {
            const ab = findAbility(id)!;
            onChange([...data.abilities, { id: newId(), name: ab.name, cost: ab.cost ?? '', description: '', ref: ab.id, affinity: false }]);
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}

function CatalogSummary({ ability }: { ability: CatalogAbility }) {
  return (
    <div className="catalog-summary">
      <p>{ability.summary}</p>
      {ability.prereq && <p className="muted small">Pré-requisito: {ability.prereq}</p>}
      {ability.affinity && (
        <p className="small">
          <span className="accent">Afinidade:</span> {ability.affinity}
        </p>
      )}
      <p className="muted tiny">Resumo não oficial · texto completo em {ability.page}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Habilidades (também usada pela ficha de Ordem 2)
// ---------------------------------------------------------------------------
export function AbilityList({
  items,
  onChange,
  costHint,
  renderExtra,
  badge,
}: {
  items: SheetAbility[];
  onChange(items: SheetAbility[]): void;
  costHint: string;
  renderExtra?: (item: SheetAbility, update: (patch: Partial<SheetAbility>) => void) => ReactNode;
  badge?: (item: SheetAbility) => ReactNode;
}) {
  const [filter, setFilter] = useState('');
  const update = (id: string, patch: Partial<SheetAbility>) => onChange(items.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  return (
    <div className="stack">
      <div className="row">
        <input className="grow txt" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar habilidades" />
        <button
          type="button"
          className="outline"
          onClick={() => onChange([...items, { id: newId(), name: 'Nova habilidade', cost: '', description: '', ref: '', affinity: false }])}
        >
          Nova Habilidade
        </button>
      </div>
      {items.length === 0 && <p className="empty-state">Nenhuma habilidade</p>}
      {items
        .filter((a) => matches(filter, a.name, a.description))
        .map((a) => (
          <Collapsible key={a.id} title={a.cost ? `${a.name} (${a.cost})` : a.name} extra={badge?.(a)}>
            {renderExtra?.(a, (patch) => update(a.id, patch))}
            <div className="edit-grid two">
              <label>
                Nome
                <Txt value={a.name} onChange={(v) => update(a.id, { name: v })} maxLength={120} />
              </label>
              <label>
                Custo
                <Txt value={a.cost} onChange={(v) => update(a.id, { cost: v })} placeholder={costHint} maxLength={40} />
              </label>
            </div>
            <Area
              value={a.description}
              onChange={(v) => update(a.id, { description: v })}
              placeholder={a.ref ? 'Anotações (opcional)' : 'Descrição (com suas palavras)'}
              rows={a.ref ? 2 : 4}
            />
            <RemoveButton onClick={() => onChange(items.filter((x) => x.id !== a.id))} />
          </Collapsible>
        ))}
    </div>
  );
}
