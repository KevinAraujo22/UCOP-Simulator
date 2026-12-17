import { useState, type CSSProperties } from 'react';
import { findAbility, findOrigin, findTrail, OP1_ATTR_LABELS, OP1_CLASSES, OP1_SKILLS, op1ClassFeatures, formatBreakdown, op1SkillBreakdown, RITUAL_BASE_COST, type CatalogAbility, type Op1Attr, type Op1Ritual, type Op1SheetData, type Sheet, op1UsesDetermination, findRitual } from '@ucop/shared';
import { useAssetUrl } from '@client/asset';
import { useGame } from '@client/game';
import { ResourceBar } from '../common';
import { SetFn, Op1DerivedT, NL, PingButton } from './shared';
import { elementColor, RitualSigil } from './RitualSigil';
import { useAttackRoller, op1AttackInfo, AttackResultCard } from './attacks';
import { AttributePentagon } from './AttributePentagon';
import { CastDialog } from './CastDialog';

// ---------------------------------------------------------------------------
// Modo de jogo: ficha na horizontal, em painéis que cabem numa tela só
// ---------------------------------------------------------------------------
type PlayPanel = 'atributos' | 'acoes' | 'pericias';

const PLAY_PANELS: { id: PlayPanel; icon: string; label: string }[] = [
  { id: 'atributos', icon: '⬟', label: 'Atributos' },
  { id: 'acoes', icon: '⚔', label: 'Ações' },
  { id: 'pericias', icon: '☰', label: 'Perícias' },
];

type ActionsTab = 'ataques' | 'rituais' | 'habilidades';

/** Escolhas de evolução: valem na criação/avanço, não durante a sessão. Ocultas por padrão no jogo. */
const BUILD_ONLY_ABILITIES = ['aumento de atributo', 'grau de treinamento', 'versatilidade', 'treinamento em perícia'];

const TRAINING_SHORT: Record<number, string> = { 0: '', 5: 'T', 10: 'V', 15: 'E' };

export function Op1PlayView({
  sheet,
  data,
  set,
  derived,
  rollTest,
  hint,
}: {
  sheet: Sheet;
  data: Op1SheetData;
  set: SetFn;
  derived: Op1DerivedT;
  rollTest(label: string, attr: Op1Attr, bonus: number, skillId?: string): void;
  hint(key: 'pv' | 'pe' | 'san' | 'pd', max: number): string;
}) {
  const { campaign, rollExpr } = useGame();
  const [panel, setPanel] = useState<PlayPanel>('atributos');
  const [actions, setActions] = useState<ActionsTab>('ataques');
  const [casting, setCasting] = useState<Op1Ritual | null>(null);
  const [openAbility, setOpenAbility] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const { result, setResult, roll: rollAttack } = useAttackRoller(sheet, data);
  const portrait = useAssetUrl(data.portrait);
  const det = op1UsesDetermination(data, campaign.determination);
  const cls = OP1_CLASSES[data.classId];
  const resourceLabel = det ? 'PD' : 'PE';
  const level = cls.survivor ? data.stage : data.xpLevel > 0 ? data.xpLevel * 5 : data.nex;
  const origin = findOrigin(data.originId);
  const trail = findTrail(data.trailId);
  const autoAbilities: CatalogAbility[] = [
    ...op1ClassFeatures(data.classId, level),
    ...(origin ? [origin.power] : []),
    ...(trail && trail.classId === data.classId ? trail.abilities.filter((a) => (a.nex ?? 0) <= level) : []),
  ];
  const abilities = [
    ...autoAbilities.map((a) => ({ key: `auto-${a.id}`, name: a.name, cost: a.cost ?? '', text: a.summary, page: a.page })),
    ...data.abilities.map((a) => {
      const cat = findAbility(a.ref);
      return { key: a.id, name: a.name, cost: a.cost || cat?.cost || '', text: [cat?.summary, a.description].filter(Boolean).join(NL + NL), page: cat?.page };
    }),
  ];
  const isVisible = (ab: { key: string; name: string }) =>
    data.abilityVisibility[ab.key] ?? !BUILD_ONLY_ABILITIES.includes(ab.name.trim().toLowerCase());
  const visibleAbilities = abilities.filter(isVisible);
  const hiddenAbilities = abilities.filter((ab) => !isVisible(ab));
  const setVisible = (key: string, visible: boolean) => set('abilityVisibility', { ...data.abilityVisibility, [key]: visible });
  const levelText = cls.survivor ? `${data.stage}º estágio` : data.xpLevel > 0 ? `Nível ${data.xpLevel}` : `NEX ${data.nex}%`;

  return (
    <div className="op1-play">
      <aside className="play-status">
        <div className="play-id">
          {portrait ? <img src={portrait} alt="" /> : <span className="play-avatar">{sheet.name.slice(0, 1).toUpperCase()}</span>}
          <div>
            <div className="play-class">{cls.name}</div>
            <div className="muted small">
              {[trail?.name ?? data.trail, levelText].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>
        <ResourceBar label="Vida" color="#b91c1c" current={data.pv.current} max={derived.pvMax} hint={hint('pv', derived.pvMax)} onChange={(v) => set('pv', { current: v })} />
        {det ? (
          <ResourceBar label="Determinação" color="#0e7490" current={data.pd.current} max={derived.pdMax} hint={hint('pd', derived.pdMax)} onChange={(v) => set('pd', { current: v })} />
        ) : (
          <>
            <ResourceBar label="Sanidade" color="#1d4ed8" current={data.san.current} max={derived.sanMax} hint={hint('san', derived.sanMax)} onChange={(v) => set('san', { current: v })} />
            <ResourceBar label="Esforço" color="#b45309" current={data.pe.current} max={derived.peMax} hint={hint('pe', derived.peMax)} onChange={(v) => set('pe', { current: v })} />
          </>
        )}
        <div className="play-defense">
          <div className="stat">
            <strong>{derived.defense}</strong>
            <span>Defesa</span>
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
      </aside>

      <section className="play-panel">
        {panel === 'atributos' && (
          <div className="play-attrs">
            <AttributePentagon values={data.attributes} editing={false} onChange={() => {}} onRoll={(attr) => rollTest(OP1_ATTR_LABELS[attr].name, attr, 0)} />
            <div className="play-facts">
              <div className="stat">
                <strong>{derived.peLimit}</strong>
                <span>{resourceLabel} / turno</span>
              </div>
              <div className="stat">
                <strong>{derived.ritualDt}</strong>
                <span>DT rituais</span>
              </div>
              <div className="stat">
                <strong>{data.movement || '—'}</strong>
                <span>Deslocamento</span>
              </div>
              {data.protection && (
                <p className="small">
                  <span className="accent">Proteção:</span> {data.protection}
                </p>
              )}
              {data.resistances && (
                <p className="small">
                  <span className="accent">Resistências:</span> {data.resistances}
                </p>
              )}
              <p className="muted tiny">Toque num atributo para rolar.</p>
            </div>
          </div>
        )}

        {panel === 'acoes' && (
          <div className="play-actions">
            <nav className="play-subtabs">
              {(
                [
                  ['ataques', `Ataques (${data.attacks.length})`],
                  ['rituais', `Rituais (${data.rituals.length})`],
                  ['habilidades', `Habilidades (${visibleAbilities.length})`],
                ] as [ActionsTab, string][]
              ).map(([id, label]) => (
                <button key={id} type="button" className={actions === id ? 'active' : ''} onClick={() => setActions(id)}>
                  {label}
                </button>
              ))}
            </nav>
            <div className="play-list">
              {actions === 'ataques' &&
                (data.attacks.length === 0 ? (
                  <p className="empty-state">Sem ataques. Crie no modo de edição.</p>
                ) : (
                  data.attacks.map((a) => {
                    const info = op1AttackInfo(a, data, derived);
                    return (
                      <div key={a.id} className="play-row">
                        <div className="grow">
                          <strong>{a.name || 'Ataque'}</strong>
                          <div className="muted small" title={info.breakdown}>
                            {info.skillName} {info.bonus >= 0 ? '+' : ''}
                            {info.bonus} · {info.damage || '—'} · {info.critical || '20/x2'}
                            {a.damageType && ` · ${a.damageType}`}
                          </div>
                        </div>
                        <button type="button" className="small primary" onClick={() => void rollAttack(a, info)}>
                          Atacar
                        </button>
                      </div>
                    );
                  })
                ))}
              {actions === 'rituais' &&
                (data.rituals.length === 0 ? (
                  <p className="empty-state">Sem rituais.</p>
                ) : (
                  data.rituals.map((r) => (
                    <div key={r.id} className="play-row element-card" style={{ '--el': elementColor(r.element) } as CSSProperties}>
                      <RitualSigil name={findRitual(r.ref)?.name ?? r.name} elements={findRitual(r.ref)?.elements ?? [r.element]} size={40} />
                      <div className="grow">
                        <strong>{r.name}</strong>
                        <div className="small">
                          <span className={`element-tag el-${r.element.toLowerCase()}`}>{`${r.element} ${r.circle}`}</span>{' '}
                          <span className="muted">
                            {RITUAL_BASE_COST[r.circle]} {resourceLabel}
                            {r.execution && ` · ${r.execution}`}
                            {r.range && ` · ${r.range}`}
                          </span>
                        </div>
                      </div>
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
                  ))
                ))}
              {actions === 'habilidades' && (
                <>
                  {visibleAbilities.length === 0 && <p className="empty-state">{abilities.length ? 'Todas estão ocultas.' : 'Sem habilidades.'}</p>}
                  {[...visibleAbilities, ...(showHidden ? hiddenAbilities : [])].map((ab) => {
                    const visible = isVisible(ab);
                    return (
                      <div key={ab.key} className={`play-row column${visible ? '' : ' is-hidden'}`}>
                        <div className="play-ability-head">
                          <button type="button" className="play-ability" onClick={() => setOpenAbility((o) => (o === ab.key ? null : ab.key))} aria-expanded={openAbility === ab.key}>
                            <strong className="grow">{ab.name}</strong>
                            {ab.cost && <span className="badge">{ab.cost}</span>}
                          </button>
                          <PingButton sheetId={sheet.id} kind={ab.key.startsWith('auto-') ? 'catalog' : 'ability'} itemId={ab.key.replace(/^auto-/, '')} />
                          <button
                            type="button"
                            className="small play-hide"
                            onClick={() => setVisible(ab.key, !visible)}
                            aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${ab.name}`}
                          >
                            {visible ? 'Ocultar' : 'Mostrar'}
                          </button>
                        </div>
                        {openAbility === ab.key && (
                          <div className="small play-ability-text">
                            {ab.text || <span className="muted">Sem descrição.</span>}
                            {ab.page && <div className="muted tiny">Resumo não oficial · {ab.page}</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {hiddenAbilities.length > 0 && (
                    <button type="button" className="link play-hidden-toggle" onClick={() => setShowHidden((v) => !v)}>
                      {showHidden ? 'Esconder as ocultas' : `Mostrar ocultas (${hiddenAbilities.length})`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {panel === 'pericias' && (
          <div className="play-skills">
            {OP1_SKILLS.map((s) => {
              const bonus = derived.skillBonus[s.id];
              const t = derived.training[s.id];
              const parts = formatBreakdown(op1SkillBreakdown(data, derived, s.id));
              return (
                <button key={s.id} type="button" className={`play-skill t${t}`} onClick={() => rollTest(s.name, s.attr, bonus, s.id)} title={parts || 'Sem bônus'}>
                  <span className="play-skill-name">
                    {s.name}
                    {TRAINING_SHORT[t] && <span className="play-skill-t">{TRAINING_SHORT[t]}</span>}
                  </span>
                  <span className="play-skill-roll">
                    {data.attributes[s.attr]}d20 {bonus >= 0 ? '+' : ''}
                    {bonus}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <nav className="play-rail" aria-label="Partes da ficha">
        {PLAY_PANELS.map((p) => (
          <button key={p.id} type="button" className={panel === p.id ? 'active' : ''} onClick={() => setPanel(p.id)} aria-pressed={panel === p.id}>
            <span className="play-rail-icon" aria-hidden>
              {p.icon}
            </span>
            <span className="play-rail-label">{p.label}</span>
          </button>
        ))}
      </nav>

      {casting && (
        <CastDialog
          sheet={sheet}
          ritual={casting}
          dt={derived.ritualDt}
          resource={{ label: resourceLabel, current: det ? data.pd.current : data.pe.current }}
          limit={derived.peLimit}
          onClose={() => setCasting(null)}
        />
      )}
      {result && <AttackResultCard key={result.id} result={result} onClose={() => setResult(null)} />}
    </div>
  );
}
