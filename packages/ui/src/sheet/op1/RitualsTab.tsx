import { useState } from 'react';
import { findRitual, OP1_ELEMENTS, OP1_RITUALS, RITUAL_BASE_COST, type Op1Ritual, type Sheet } from '@ucop/shared';
import { useGame } from '@client/game';
import { CatalogPicker } from '../CatalogPicker';
import { Area, Collapsible, matches, newId, Txt } from '../common';
import { PingButton, RemoveButton } from './shared';
import { CastDialog } from './CastDialog';
import { RitualSigil } from './RitualSigil';

// ---------------------------------------------------------------------------
// Rituais
// ---------------------------------------------------------------------------
export function RitualsTab({
  sheet,
  rituals,
  onChange,
  dt,
  resource,
  limit,
}: {
  sheet: Sheet;
  rituals: Op1Ritual[];
  onChange(v: Op1Ritual[]): void;
  dt: number;
  resource: { label: string; current: number };
  limit: number;
}) {
  const { rollExpr } = useGame();
  const [filter, setFilter] = useState('');
  const [picker, setPicker] = useState(false);
  const [casting, setCasting] = useState<Op1Ritual | null>(null);
  const update = (id: string, patch: Partial<Op1Ritual>) => onChange(rituals.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const taken = new Set(rituals.map((r) => r.ref));
  const blank = (): Op1Ritual => ({
    id: newId(),
    name: 'Novo ritual',
    element: 'Conhecimento',
    circle: 1,
    execution: '',
    range: '',
    target: '',
    duration: '',
    resistance: '',
    description: '',
    discente: '',
    verdadeiro: '',
    roll: '',
    ref: '',
  });

  return (
    <div className="stack">
      <div className="row">
        <input className="grow txt" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar rituais" />
        <div className="stat inline">
          <span>DT de rituais</span>
          <strong>{dt}</strong>
        </div>
      </div>
      <div className="row end">
        <button type="button" className="outline" onClick={() => onChange([...rituals, blank()])}>
          Novo Ritual
        </button>
        <button type="button" className="primary" onClick={() => setPicker(true)}>
          Adicionar do livro
        </button>
      </div>
      {rituals.length === 0 && <p className="empty-state">Nenhum ritual</p>}
      {rituals
        .filter((r) => matches(filter, r.name, r.element, r.description))
        .map((r) => {
          const cat = findRitual(r.ref);
          return (
            <Collapsible
              key={r.id}
              title={
                <span className="ritual-title">
                  <RitualSigil name={cat?.name ?? r.name} elements={cat?.elements ?? [r.element]} size={34} generic />
                  {r.name}
                </span>
              }
              subtitle={
                <>
                  <span className={`element-tag el-${r.element.toLowerCase()}`}>{`${r.element} ${r.circle}`.trim()}</span>{' '}
                  <span className="muted small">
                    {RITUAL_BASE_COST[r.circle]} {resource.label}{r.execution && ` · ${r.execution}`}
                    {r.range && ` · ${r.range}`}
                  </span>
                </>
              }
              extra={
                <div className="row">
                  <PingButton sheetId={sheet.id} kind="ritual" itemId={r.id} />
                  {r.roll && (
                    <button type="button" className="small" onClick={() => void rollExpr(r.roll, `${sheet.name} · ${r.name}`)}>
                      Rolar
                    </button>
                  )}
                  <button type="button" className="small primary" onClick={() => setCasting(r)}>
                    Conjurar
                  </button>
                </div>
              }
            >
              {cat && (
                <div className="catalog-summary">
                  <p>{cat.summary}</p>
                  {(cat.discente || cat.verdadeiro) && (
                    <p className="small">
                      {cat.discente ? <span className="accent">Discente (+{cat.discente} PE) </span> : null}
                      {cat.verdadeiro ? <span className="accent">Verdadeiro (+{cat.verdadeiro} PE)</span> : null}
                    </p>
                  )}
                  <p className="muted tiny">Resumo não oficial · texto completo em {cat.page}</p>
                </div>
              )}
              <div className="edit-grid">
                <label>
                  Nome
                  <Txt value={r.name} onChange={(v) => update(r.id, { name: v })} maxLength={120} />
                </label>
                <label>
                  Elemento
                  <select value={r.element} onChange={(e) => update(r.id, { element: e.target.value })}>
                    {OP1_ELEMENTS.map((el) => (
                      <option key={el}>{el}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Círculo
                  <select value={r.circle} onChange={(e) => update(r.id, { circle: Number(e.target.value) })}>
                    {[1, 2, 3, 4].map((c) => (
                      <option key={c} value={c}>
                        {c}º
                      </option>
                    ))}
                  </select>
                </label>
                {(
                  [
                    ['execution', 'Execução'],
                    ['range', 'Alcance'],
                    ['target', 'Alvo/Área'],
                    ['duration', 'Duração'],
                    ['resistance', 'Resistência'],
                    ['roll', 'Rolagem (ex.: 3d8)'],
                  ] as [keyof Op1Ritual, string][]
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <Txt value={String(r[key])} onChange={(v) => update(r.id, { [key]: v })} maxLength={120} />
                  </label>
                ))}
              </div>
              <Area
                value={r.description}
                onChange={(v) => update(r.id, { description: v })}
                placeholder={cat ? 'Anotações (opcional)' : 'Efeito (com suas palavras)'}
                rows={cat ? 2 : 3}
              />
              {!cat && (
                <>
                  <Area value={r.discente} onChange={(v) => update(r.id, { discente: v })} placeholder="Discente (+PE)" rows={2} />
                  <Area value={r.verdadeiro} onChange={(v) => update(r.id, { verdadeiro: v })} placeholder="Verdadeiro (+PE)" rows={2} />
                </>
              )}
              <RemoveButton onClick={() => onChange(rituals.filter((x) => x.id !== r.id))} />
            </Collapsible>
          );
        })}
      {casting && (
        <CastDialog sheet={sheet} ritual={casting} dt={dt} resource={resource} limit={limit} onClose={() => setCasting(null)} />
      )}
      {picker && (
        <CatalogPicker
          title="Rituais"
          entries={OP1_RITUALS.map((r) => ({
            id: r.id,
            name: r.name,
            group: r.elements.length > 1 ? 'Vários' : r.elements[0],
            subtitle: `${r.circle}º círculo · ${RITUAL_BASE_COST[r.circle]} ${resource.label} · ${r.execution} · ${r.range}`,
            summary: r.summary,
            elements: r.elements,
            page: r.page,
            taken: taken.has(r.id),
          }))}
          onClose={() => setPicker(false)}
          onPick={(id) => {
            const r = findRitual(id)!;
            onChange([
              ...rituals,
              {
                ...blank(),
                name: r.name,
                element: r.elements[0],
                circle: r.circle,
                execution: r.execution,
                range: r.range,
                target: r.target,
                duration: r.duration,
                resistance: r.resistance,
                roll: r.roll ?? '',
                ref: r.id,
              },
            ]);
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}
