import { useMemo, useState } from 'react';
import { describeEffects, findOrigin, findTrail, OP1_ATTR_LABELS, OP1_CLASSES, OP1_NEX_VALUES, OP1_ORIGINS, OP1_SKILLS, OP1_TRAILS, OP1_TRAINING, op1Derive, formatBreakdown, op1Skill, op1SkillBreakdown, op1TestExpression, type Op1Attr, type Op1SheetData, type Sheet, op1UsesDetermination } from '@ucop/shared';
import { Op1CreationWizard } from './Op1Creation';
import { memberName, useGame } from '@client/game';
import { Area, Collapsible, DieButton, Num, Portrait, ResourceBar, Txt, useSheetEditor } from '../common';
import { OptionalRules } from './OptionalRules';
import { NL } from './shared';
import { Op1PlayView } from './PlayView';
import { AttributePentagon } from './AttributePentagon';
import { CombatTab } from './CombatTab';
import { Op1AbilitiesTab } from './AbilitiesTab';
import { RitualsTab } from './RitualsTab';
import { InventoryTab } from './InventoryTab';

type Tab = 'combate' | 'habilidades' | 'rituais' | 'inventario' | 'descricao';

const TABS: { id: Tab; label: string }[] = [
  { id: 'combate', label: 'Combate' },
  { id: 'habilidades', label: 'Habilidades' },
  { id: 'rituais', label: 'Rituais' },
  { id: 'inventario', label: 'Inventário' },
  { id: 'descricao', label: 'Descrição' },
];

export function Op1SheetView({ sheet, mode = 'edit' }: { sheet: Sheet; mode?: 'edit' | 'play' }) {
  const { campaign, members, rollExpr } = useGame();
  const { data, set, setIn } = useSheetEditor<Op1SheetData>(sheet);
  const derived = useMemo(() => op1Derive(data), [data]);
  const [tab, setTab] = useState<Tab>('combate');
  const [editAttrs, setEditAttrs] = useState(false);
  const det = op1UsesDetermination(data, campaign.determination);
  const cls = OP1_CLASSES[data.classId];
  const resourceLabel = det ? 'PD' : 'PE';

  /** Detalhamento de um máximo: base da classe + cada fonte automática + ajuste manual. */
  const hint = (key: 'pv' | 'pe' | 'san' | 'pd', max: number) => {
    const lines: string[] = [];
    let auto = 0;
    for (const src of derived.sources) {
      const v = (src.effects[key] ?? 0) + (key === 'pd' ? (src.effects.pe ?? 0) : 0);
      if (v) {
        auto += v;
        lines.push(`${src.label}: ${v > 0 ? '+' : ''}${v}`);
      }
    }
    const manual = data.bonus[key];
    if (manual) lines.push(`Ajuste manual: ${manual > 0 ? '+' : ''}${manual}`);
    return [`Classe e NEX: ${max - auto - manual}`, ...lines].join(NL);
  };

  const rollTest = (label: string, attr: Op1Attr, bonus: number, skillId?: string) => {
    const parts = skillId ? formatBreakdown(op1SkillBreakdown(data, derived, skillId)) : '';
    void rollExpr(op1TestExpression(data.attributes[attr], bonus), `${sheet.name} · ${label}${parts ? ` (${parts})` : ''}`.slice(0, 240));
  };

  if (data.creating) return <Op1CreationWizard sheet={sheet} data={data} set={set} />;
  if (mode === 'play') {
    return <Op1PlayView sheet={sheet} data={data} set={set} derived={derived} rollTest={rollTest} hint={hint} />;
  }

  return (
    <div className="op1-sheet">
      <header className="sheet-header">
        <Portrait url={data.portrait} onChange={(url) => set('portrait', url)} />
        <div className="sheet-header-fields">
          <label>
            Origem
            <select
              value={data.originId}
              onChange={(e) => {
                const o = findOrigin(e.target.value);
                set('originId', e.target.value);
                if (o) set('origin', o.name);
              }}
              aria-label="Origem"
            >
              <option value="">Personalizada…</option>
              {OP1_ORIGINS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            {!data.originId && <Txt value={data.origin} onChange={(v) => set('origin', v)} placeholder="Nome da origem" maxLength={80} />}
          </label>
          <label>
            Jogador
            <input className="txt" value={memberName(members, sheet.ownerId)} disabled />
          </label>
          <label>
            Classe
            <select
              value={data.classId}
              onChange={(e) => {
                set('classId', e.target.value as Op1SheetData['classId']);
                // A trilha pertence à classe: ao trocar de classe, ela é desmarcada.
                if (findTrail(data.trailId)?.classId !== e.target.value) set('trailId', '');
              }}
            >
              {Object.entries(OP1_CLASSES).map(([id, c]) => (
                <option key={id} value={id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Trilha
            <select
              value={data.trailId}
              onChange={(e) => {
                const t = findTrail(e.target.value);
                set('trailId', e.target.value);
                if (t) set('trail', t.name);
              }}
              aria-label="Trilha"
            >
              <option value="">{data.trailId || data.trail ? 'Personalizada…' : 'Nenhuma'}</option>
              {OP1_TRAILS.filter((t) => t.classId === data.classId).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {!data.trailId && <Txt value={data.trail} onChange={(v) => set('trail', v)} placeholder="Nome da trilha" maxLength={80} />}
          </label>
        </div>
      </header>

      <div className="op1-cols">
        {/* ------------------------------------------------ coluna esquerda */}
        <section className="op1-left">
          <div className="attr-wrap">
            <button
              type="button"
              className="link attr-edit"
              onClick={() => setEditAttrs((v) => !v)}
              title="Editar atributos"
            >
              {editAttrs ? 'concluir' : '✎ editar'}
            </button>
            <AttributePentagon
              values={data.attributes}
              editing={editAttrs}
              onChange={(attr, v) => setIn('attributes', { [attr]: v })}
              onRoll={(attr) => rollTest(OP1_ATTR_LABELS[attr].name, attr, 0)}
            />
          </div>
          <OptionalRules
            determination={det}
            xpLevel={data.xpLevel}
            nex={data.nex}
            survivor={!!cls.survivor}
            onDetermination={(v) => set('determination', v)}
            onXpLevel={(v) => set('xpLevel', v)}
          />

          <div className="stat-row">
            {cls.survivor ? (
              <label className="stat">
                <select value={data.stage} onChange={(e) => set('stage', Number(e.target.value))}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <option key={s} value={s}>
                      {s}º
                    </option>
                  ))}
                </select>
                <span>Estágio</span>
              </label>
            ) : (
              <>
                <label className="stat">
                  <select value={data.nex} onChange={(e) => set('nex', Number(e.target.value))}>
                    {OP1_NEX_VALUES.map((n) => (
                      <option key={n} value={n}>
                        {n}%
                      </option>
                    ))}
                  </select>
                  <span>NEX</span>
                </label>
                {data.xpLevel > 0 && (
                  <label className="stat">
                    <Num value={data.xpLevel} min={1} max={20} onChange={(v) => set('xpLevel', v)} />
                    <span>Nível</span>
                  </label>
                )}
              </>
            )}
            <div className="stat">
              <strong>{derived.peLimit}</strong>
              <span>{resourceLabel} / turno</span>
            </div>
            <label className="stat wide">
              <Txt value={data.movement} onChange={(v) => set('movement', v)} label="Deslocamento" />
              <span>Deslocamento</span>
            </label>
          </div>

          <ResourceBar
            label="Vida"
            color="#b91c1c"
            current={data.pv.current}
            max={derived.pvMax}
            hint={hint('pv', derived.pvMax)}
            onChange={(v) => set('pv', { current: v })}
          />
          {det ? (
            <ResourceBar
              label="Determinação"
              color="#0e7490"
              current={data.pd.current}
              max={derived.pdMax}
              hint={hint('pd', derived.pdMax)}
              onChange={(v) => set('pd', { current: v })}
            />
          ) : (
            <>
              <ResourceBar
                label="Sanidade"
                color="#1d4ed8"
                current={data.san.current}
                max={derived.sanMax}
                hint={hint('san', derived.sanMax)}
                onChange={(v) => set('san', { current: v })}
              />
              <ResourceBar
                label="Esforço"
                color="#b45309"
                current={data.pe.current}
                max={derived.peMax}
                hint={hint('pe', derived.peMax)}
                onChange={(v) => set('pe', { current: v })}
              />
            </>
          )}

          <div className="defense-row">
            <div className="shield" title="Defesa">
              <span>{derived.defense}</span>
            </div>
            <div className="defense-formula">
              <strong>Defesa</strong>
              <div className="row small">
                = 10 + AGI +
                <span
                  className="auto-box"
                  title={
                    derived.sources
                      .filter((src) => src.effects.defense)
                      .map((src) => `${src.label}: +${src.effects.defense}`)
                      .join(NL) || 'Nenhum item ou habilidade'
                  }
                >
                  {derived.effects.defense ?? 0}
                </span>
                +
                <Num
                  value={data.defense.equipment + data.defense.other}
                  min={-50}
                  max={50}
                  onChange={(v) => setIn('defense', { equipment: 0, other: v })}
                  title="Outros"
                />
              </div>
              <div className="muted tiny">equip. (auto) · outros{derived.overloaded && ' · sobrecarregado −5'}</div>
            </div>
            <div className="stat">
              <strong>{derived.block}</strong>
              <span>Bloqueio</span>
            </div>
            <div className="stat">
              <strong>{derived.dodge}</strong>
              <span>Esquiva</span>
            </div>
          </div>

          <label className="line-field">
            Proteção
            <Txt value={data.protection} onChange={(v) => set('protection', v)} maxLength={120} />
          </label>
          <label className="line-field">
            Resistências
            <Txt value={data.resistances} onChange={(v) => set('resistances', v)} maxLength={300} />
          </label>
          <label className="line-field">
            Proficiências
            <Txt value={data.proficiencies} onChange={(v) => set('proficiencies', v)} maxLength={300} />
          </label>

          <Collapsible
            title="Bônus automáticos"
            subtitle={derived.sources.length ? `${derived.sources.length} fonte(s) aplicada(s)` : 'Nenhum no momento'}
          >
            {derived.sources.length === 0 && <p className="muted small">Origem, trilha, habilidades e itens do livro aplicam bônus aqui.</p>}
            <ul className="plain">
              {derived.sources.map((src, i) => (
                <li key={i} className="row small">
                  <span className={`badge src-${src.kind}`}>{src.kind}</span>
                  <span className="grow">{src.label}</span>
                  <span className="accent">{describeEffects(src.effects)}</span>
                </li>
              ))}
            </ul>
          </Collapsible>
          <Collapsible title="Ajustes nos valores" subtitle="Bônus manuais (o que o catálogo não calcula)">
            <div className="adjust-grid">
              {(
                [
                  ['pv', 'PV máx.'],
                  ...(det ? [['pd', 'PD máx.']] : [['pe', 'PE máx.'], ['san', 'SAN máx.']]),
                  ['peLimit', `Limite ${resourceLabel}`],
                  ['ritualDt', 'DT rituais'],
                  ['load', 'Carga'],
                ] as [keyof Op1SheetData['bonus'], string][]
              ).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <Num value={data.bonus[key]} min={-999} max={999} onChange={(v) => setIn('bonus', { [key]: v })} />
                </label>
              ))}
            </div>
          </Collapsible>
        </section>

        {/* ------------------------------------------------ perícias */}
        <section className="op1-skills">
          <h4>Perícias</h4>
          <table className="skills-table">
            <thead>
              <tr>
                <th />
                <th>Perícia</th>
                <th>Dados</th>
                <th>Bônus</th>
                <th>Treino</th>
                <th>Outros</th>
              </tr>
            </thead>
            <tbody>
              {OP1_SKILLS.map((s) => {
                const sk = op1Skill(data, s.id);
                const bonus = derived.skillBonus[s.id];
                const effective = derived.training[s.id];
                const fromOrigin = derived.originSkills.includes(s.id);
                return (
                  <tr key={s.id} className={`t${effective}`}>
                    <td>
                      <DieButton title={`Rolar ${s.name}`} onClick={() => rollTest(s.name, s.attr, bonus, s.id)} />
                    </td>
                    <td className="skill-name">
                      <button type="button" className="link plain" onClick={() => rollTest(s.name, s.attr, bonus, s.id)}>
                        {s.name}
                        {s.trainedOnly && '*'}
                        {s.load && '+'}
                      </button>
                      {fromOrigin && (
                        <span className="origin-mark" title="Treinada pela origem">
                          ◆
                        </span>
                      )}
                    </td>
                    <td className="dim">({OP1_ATTR_LABELS[s.attr].short})</td>
                    <td className={derived.sources.some((src) => src.effects.skills?.[s.id]) ? 'accent bonus-cell' : 'dim'} title={formatBreakdown(op1SkillBreakdown(data, derived, s.id)) || 'Sem bônus'}>
                      ({bonus})
                    </td>
                    <td>
                      <select
                        className="training"
                        value={effective}
                        title={fromOrigin ? 'Treinada pela origem (mínimo 5)' : undefined}
                        onChange={(e) =>
                          set('skills', {
                            ...data.skills,
                            [s.id]: { ...sk, training: Number(e.target.value) as 0 | 5 | 10 | 15 },
                          })
                        }
                        aria-label={`Treino em ${s.name}`}
                      >
                        {OP1_TRAINING.map((t) => (
                          <option key={t.value} value={t.value} title={t.label}>
                            {t.value}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <Num
                        value={sk.other}
                        min={-50}
                        max={50}
                        title={`Outros bônus em ${s.name}`}
                        onChange={(v) => set('skills', { ...data.skills, [s.id]: { ...sk, other: v } })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted tiny">+ penalidade de carga · * somente treinada · clique no nome para rolar</p>
        </section>

        {/* ------------------------------------------------ abas */}
        <section className="op1-tabs">
          <nav className="sheet-tabs">
            {TABS.map((t) => (
              <button key={t.id} type="button" className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          {tab === 'combate' && <CombatTab sheet={sheet} data={data} set={set} derived={derived} />}
          {tab === 'habilidades' && (
            <Op1AbilitiesTab sheetId={sheet.id} data={data} derived={derived} onChange={(v) => set('abilities', v)} costHint={`ex.: 2 ${resourceLabel}`} />
          )}
          {tab === 'rituais' && (
            <RitualsTab
              sheet={sheet}
              rituals={data.rituals}
              onChange={(v) => set('rituals', v)}
              dt={derived.ritualDt}
              resource={{ label: resourceLabel, current: det ? data.pd.current : data.pe.current }}
              limit={derived.peLimit}
            />
          )}
          {tab === 'inventario' && (
            <InventoryTab
              data={data}
              setIn={setIn}
              derived={derived}
              onAttack={(attack) => {
                set('attacks', [...data.attacks, attack]);
                setTab('combate');
              }}
            />
          )}
          {tab === 'descricao' && (
            <div className="stack">
              {(
                [
                  ['notes', 'Anotações', 'Anotações pessoais do agente…'],
                  ['appearance', 'Aparência', 'Nome, gênero, idade, descrição física…'],
                  ['personality', 'Personalidade', 'Traços marcantes, opiniões, ideais…'],
                  ['history', 'Histórico', 'Infância, família, contato com o paranormal…'],
                  ['objective', 'Objetivo', 'Por que ele faz parte da Ordem?'],
                ] as [keyof Op1SheetData['description'], string, string][]
              ).map(([key, label, ph]) => (
                <label key={key} className="area-field">
                  {label}
                  <Area value={data.description[key]} placeholder={ph} onChange={(v) => setIn('description', { [key]: v })} />
                </label>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
