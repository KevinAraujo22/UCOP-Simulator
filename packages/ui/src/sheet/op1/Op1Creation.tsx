import { useMemo, useState } from 'react';
import {
  findOrigin,
  OP1_ATTR_LABELS,
  OP1_ATTR_START_MAX,
  OP1_ATTRS,
  OP1_CLASS_SKILLS,
  OP1_CLASSES,
  OP1_NEX_VALUES,
  OP1_ORIGINS,
  OP1_SKILLS,
  op1AttributeBudget,
  op1AttributePoints,
  op1Derive,
  op1FreeSkillCount,
  op1UsesDetermination,
  type Op1Attr,
  type Op1SheetData,
  type Sheet,
} from '@ucop/shared';
import { useGame } from '@client/game';
import { Area, newId, Portrait, Txt } from '../common';
import { OptionalRules } from './OptionalRules';

type ClassId = Op1SheetData['classId'];
type SetFn = <K extends keyof Op1SheetData>(key: K, value: Op1SheetData[K]) => void;

const STEPS = ['Atributos', 'Origem', 'Classe', 'Toques finais'] as const;

/** Descrições curtas, com nossas palavras. */
const ATTR_HINTS: Record<Op1Attr, string> = {
  agi: 'Coordenação, reflexos e destreza. Soma na Defesa.',
  for: 'Potência muscular e atletismo. Dados em testes de Luta.',
  int: 'Raciocínio, memória e estudo. Dá perícias treinadas extras.',
  pre: 'Sentidos, vontade e carisma. Soma nos PE.',
  vig: 'Saúde e resistência física. Soma nos PV.',
};
const CLASS_HINTS: Record<ClassId, string> = {
  combatente: 'Linha de frente: armas, luta e resistência. Mais PV, menos Sanidade.',
  especialista: 'Perícia e improviso: investigação, técnica e lábia. Muitas perícias treinadas.',
  ocultista: 'Estuda o Outro Lado e conjura rituais. Mais PE e Sanidade, menos PV.',
  sobrevivente: 'Pessoa comum (Sobrevivendo ao Horror). Evolui por estágios e é mais fraca de propósito.',
};
const skillName = (id: string) => OP1_SKILLS.find((s) => s.id === id)?.name ?? id;
const bookOf = (page: string) => page.replace(/\s*p\.\s*\d.*$/, '');

interface Draft {
  name: string;
  attributes: Record<Op1Attr, number>;
  originId: string;
  custom: { name: string; skills: [string, string]; power: string; powerText: string };
  classId: ClassId;
  pairs: string[];
  free: string[];
  nex: number;
  determination: boolean;
  xpLevel: number;
  portrait: string | null;
  description: Op1SheetData['description'];
}

/** Passo a passo de criação de personagem (Ordem 1). Ao concluir, a ficha fica livre para editar. */
export function Op1CreationWizard({ sheet, data, set }: { sheet: Sheet; data: Op1SheetData; set: SetFn }) {
  const { socket, flash, campaign } = useGame();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(() => ({
    name: sheet.name,
    attributes: { ...data.attributes },
    originId: data.originId,
    custom: { name: '', skills: ['', ''], power: '', powerText: '' },
    classId: data.classId,
    pairs: [],
    free: [],
    nex: 5,
    determination: op1UsesDetermination(data, campaign.determination),
    xpLevel: data.xpLevel,
    portrait: data.portrait,
    description: { ...data.description },
  }));
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  const origin = findOrigin(d.originId);
  const originSkills = (origin ? origin.skills : d.custom.skills).filter(Boolean);
  const rule = OP1_CLASS_SKILLS[d.classId];
  const freeCount = op1FreeSkillCount(d.classId, d.attributes.int, originSkills);
  const budget = op1AttributeBudget(d.attributes, d.classId);
  // Escolhas que deixaram de valer (ex.: a origem passou a dar a mesma perícia) saem da conta.
  const pairs = rule.pairs.map((pair, i) => (pair.every((s) => originSkills.includes(s)) ? 'origem' : (d.pairs[i] ?? '')));
  const classTaken = new Set([...rule.fixed, ...pairs.filter((p) => p && p !== 'origem')]);
  const free = d.free.filter((s) => !originSkills.includes(s) && !classTaken.has(s));

  const problems: string[][] = [
    [
      ...(budget.left > 0 ? [`Ainda faltam ${budget.left} ponto(s) de atributo.`] : []),
      ...(budget.left < 0 ? [`Você gastou ${-budget.left} ponto(s) a mais.`] : []),
      ...(budget.zeros > 1 ? ['Só um atributo pode ficar em 0.'] : []),
    ],
    origin || d.custom.name.trim() ? [] : ['Escolha uma origem (ou crie a sua).'],
    [
      ...(pairs.some((p) => !p) ? ['Escolha uma perícia de cada par da classe.'] : []),
      ...(free.length !== freeCount ? [`Escolha ${freeCount} perícia(s) livre(s) — faltam ${freeCount - free.length}.`] : []),
    ],
    d.name.trim() ? [] : ['Dê um nome ao personagem.'],
  ];
  const allOk = problems.every((p) => p.length === 0);

  const final = useMemo(() => {
    const trained = new Set<string>([...rule.fixed, ...pairs.filter((p) => p && p !== 'origem'), ...free]);
    if (!origin) d.custom.skills.filter(Boolean).forEach((s) => trained.add(s));
    const skills: Op1SheetData['skills'] = {};
    trained.forEach((s) => (skills[s] = { training: 5, other: 0 }));
    const survivor = !!OP1_CLASSES[d.classId].survivor;
    const next: Op1SheetData = {
      ...data,
      creating: false,
      attributes: d.attributes,
      originId: origin ? origin.id : '',
      origin: origin ? origin.name : d.custom.name.trim(),
      classId: d.classId,
      trailId: '',
      trail: '',
      nex: survivor ? 0 : d.nex,
      stage: 1,
      determination: d.determination,
      xpLevel: survivor ? 0 : d.xpLevel,
      skills,
      portrait: d.portrait,
      description: d.description,
      abilities:
        !origin && d.custom.power.trim()
          ? [...data.abilities, { id: newId(), name: d.custom.power.trim(), cost: '', description: d.custom.powerText, ref: '', affinity: false }]
          : data.abilities,
    };
    const der = op1Derive(next);
    next.pv = { current: der.pvMax };
    next.pe = { current: der.peMax };
    next.san = { current: der.sanMax };
    next.pd = { current: der.pdMax };
    return { next, der, trained: [...trained] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, data]);

  const finish = () => {
    const { next } = final;
    (Object.keys(next) as (keyof Op1SheetData)[]).forEach((k) => {
      if (next[k] !== data[k]) set(k, next[k] as never);
    });
    const name = d.name.trim();
    if (name && name !== sheet.name) socket.emit('sheet:update', { id: sheet.id, name }, (res) => !res.ok && flash(res.error));
  };
  const skip = () => {
    if (!window.confirm('Pular o passo a passo? A ficha fica livre para editar, sem as regras de criação.')) return;
    // O que já foi escolhido nas regras opcionais vale mesmo pulando.
    if (d.determination !== op1UsesDetermination(data, campaign.determination)) set('determination', d.determination);
    if (d.xpLevel !== data.xpLevel) set('xpLevel', d.xpLevel);
    set('creating', false);
  };

  return (
    <div className="wizard">
      <nav className="wizard-steps" aria-label="Etapas da criação">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            className={`wizard-step${i === step ? ' active' : ''}${problems[i].length === 0 ? ' done' : ''}`}
            onClick={() => setStep(i)}
            aria-current={i === step ? 'step' : undefined}
          >
            <span className="wizard-step-n">{problems[i].length === 0 && i !== step ? '✓' : i + 1}</span>
            <span className="wizard-step-label">{label}</span>
          </button>
        ))}
      </nav>

      <div className="wizard-body">
        {step === 0 && (
          <div className="wizard-cols">
            <div className="wizard-intro">
              <h3>Atributos</h3>
              <p>
                Todo atributo começa em <strong>1</strong> e você tem <strong>{op1AttributePoints(d.classId)} pontos</strong> para
                distribuir{d.classId === 'sobrevivente' && ' (sobrevivente recebe 3)'}. Pode baixar <strong>um</strong> atributo para 0 e
                ganhar 1 ponto extra. Na criação, o máximo é {OP1_ATTR_START_MAX}.
              </p>
              <div className={`wizard-budget${budget.left === 0 ? ' ok' : budget.left < 0 ? ' over' : ''}`}>
                <strong>{budget.left}</strong> ponto(s) restante(s)
              </div>
              <p className="muted small">O valor do atributo é quantos d20 você rola nos testes ligados a ele.</p>
              <OptionalRules
                determination={d.determination}
                xpLevel={d.xpLevel}
                nex={d.nex}
                survivor={d.classId === 'sobrevivente'}
                onDetermination={(determination) => patch({ determination })}
                onXpLevel={(xpLevel) => patch({ xpLevel })}
              />
            </div>
            <div className="wizard-attrs">
              {OP1_ATTRS.map((a) => {
                const v = d.attributes[a];
                const canUp = v < OP1_ATTR_START_MAX && budget.left > 0;
                const canDown = v > 1 || (v === 1 && budget.zeros === 0);
                return (
                  <div key={a} className="wizard-attr">
                    <div className="wizard-attr-head">
                      <strong>{OP1_ATTR_LABELS[a].short}</strong>
                      <span className="muted small">{OP1_ATTR_LABELS[a].name}</span>
                    </div>
                    <div className="wizard-attr-ctrl">
                      <button type="button" disabled={!canDown} onClick={() => patch({ attributes: { ...d.attributes, [a]: v - 1 } })} aria-label={`Diminuir ${OP1_ATTR_LABELS[a].name}`}>
                        −
                      </button>
                      <span className="wizard-attr-v">{v}</span>
                      <button type="button" disabled={!canUp} onClick={() => patch({ attributes: { ...d.attributes, [a]: v + 1 } })} aria-label={`Aumentar ${OP1_ATTR_LABELS[a].name}`}>
                        +
                      </button>
                    </div>
                    <p className="muted small">{ATTR_HINTS[a]}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && <OriginStep d={d} patch={patch} />}

        {step === 2 && (
          <div className="stack">
            <div className="wizard-intro">
              <h3>Classe</h3>
              <p>A classe é o treinamento que o agente recebeu e define seu papel no grupo. A trilha é escolhida depois, ao chegar em NEX 10%.</p>
            </div>
            <div className="wizard-classes">
              {(Object.keys(OP1_CLASSES) as ClassId[]).map((id) => {
                const c = OP1_CLASSES[id];
                const per = c.survivor ? 'estágio' : 'NEX';
                return (
                  <button
                    key={id}
                    type="button"
                    className={`wizard-class${d.classId === id ? ' active' : ''}`}
                    onClick={() => patch({ classId: id, pairs: [], free: [] })}
                    aria-pressed={d.classId === id}
                  >
                    <strong className="wizard-class-name">{c.name}</strong>
                    <span className="small">{CLASS_HINTS[id]}</span>
                    <span className="wizard-class-stats">
                      <span>
                        <b>PV</b> {c.pv[0]}+VIG <em>+{c.pv[1]}+VIG/{per}</em>
                      </span>
                      <span>
                        <b>PE</b> {c.pe[0]}+PRE <em>+{c.pe[1]}+PRE/{per}</em>
                      </span>
                      <span>
                        <b>SAN</b> {c.san[0]} <em>+{c.san[1]}/{per}</em>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="wizard-skills">
              <h4>Perícias treinadas</h4>
              <p className="small">
                {originSkills.length > 0 && (
                  <>
                    Da origem: <strong>{originSkills.map(skillName).join(', ')}</strong>.{' '}
                  </>
                )}
                {rule.fixed.length > 0 && (
                  <>
                    Da classe: <strong>{rule.fixed.map(skillName).join(', ')}</strong>.{' '}
                  </>
                )}
                Livres: {rule.free} + Intelecto ({d.attributes.int})
                {freeCount !== rule.free + d.attributes.int && ' + repetidas da origem'} = <strong>{freeCount}</strong>.
              </p>
              {rule.pairs.map((pair, i) =>
                pairs[i] === 'origem' ? null : (
                  <div key={i} className="wizard-pair">
                    <span className="muted small">Uma das duas:</span>
                    {pair.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`chip${pairs[i] === s ? ' active' : ''}`}
                        disabled={originSkills.includes(s)}
                        title={originSkills.includes(s) ? 'Já vem da origem' : undefined}
                        onClick={() => {
                          const next = [...d.pairs];
                          next[i] = s;
                          patch({ pairs: next });
                        }}
                      >
                        {skillName(s)}
                      </button>
                    ))}
                  </div>
                ),
              )}
              <div className="wizard-free-head small">
                Livres escolhidas: <strong>{free.length}</strong> / {freeCount}
              </div>
              <div className="wizard-skill-grid">
                {OP1_SKILLS.map((s) => {
                  const fromOrigin = originSkills.includes(s.id);
                  const fromClass = classTaken.has(s.id);
                  const on = fromOrigin || fromClass || free.includes(s.id);
                  const locked = fromOrigin || fromClass;
                  const full = !on && free.length >= freeCount;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`chip${on ? ' active' : ''}${locked ? ' locked' : ''}`}
                      disabled={locked || full}
                      title={fromOrigin ? 'Da origem' : fromClass ? 'Da classe' : full ? 'Você já escolheu todas' : undefined}
                      onClick={() => patch({ free: free.includes(s.id) ? free.filter((x) => x !== s.id) : [...free, s.id] })}
                    >
                      {s.name}
                      {fromOrigin ? ' ◆' : ''}
                    </button>
                  );
                })}
              </div>
              <p className="muted tiny">◆ da origem · as perícias marcadas com * no livro só podem ser usadas por quem é treinado</p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="wizard-cols">
            <div className="stack">
              <h3>Toques finais</h3>
              <div className="row wizard-who">
                <Portrait url={d.portrait} onChange={(url) => patch({ portrait: url })} />
                <div className="stack grow">
                  <label>
                    Nome
                    <Txt value={d.name} onChange={(v) => patch({ name: v })} maxLength={80} />
                  </label>
                  {!OP1_CLASSES[d.classId].survivor && (
                    <label>
                      NEX inicial
                      <select value={d.nex} onChange={(e) => patch({ nex: Number(e.target.value) })}>
                        {OP1_NEX_VALUES.map((n) => (
                          <option key={n} value={n}>
                            {n}%
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </div>
              {(
                [
                  ['appearance', 'Aparência', 'Como o agente é por fora…'],
                  ['personality', 'Personalidade', 'Traços marcantes, manias, ideais…'],
                  ['history', 'Histórico', 'De onde veio, o que viveu…'],
                  ['objective', 'Objetivo', 'Por que entrou na Ordem?'],
                ] as [keyof Op1SheetData['description'], string, string][]
              ).map(([key, label, ph]) => (
                <label key={key} className="area-field">
                  {label}
                  <Area value={d.description[key]} placeholder={ph} rows={2} onChange={(v) => patch({ description: { ...d.description, [key]: v } })} />
                </label>
              ))}
            </div>
            <div className="wizard-summary">
              <h4>Resumo</h4>
              <dl>
                <dt>Origem</dt>
                <dd>{origin?.name || d.custom.name || '—'}</dd>
                <dt>Classe</dt>
                <dd>{OP1_CLASSES[d.classId].name}</dd>
                <dt>Atributos</dt>
                <dd>{OP1_ATTRS.map((a) => `${OP1_ATTR_LABELS[a].short} ${d.attributes[a]}`).join(' · ')}</dd>
                <dt>{d.determination ? 'PV / PD' : 'PV / PE / SAN'}</dt>
                <dd>
                  {d.determination ? `${final.der.pvMax} / ${final.der.pdMax}` : `${final.der.pvMax} / ${final.der.peMax} / ${final.der.sanMax}`}
                </dd>
                <dt>Defesa</dt>
                <dd>{final.der.defense}</dd>
                <dt>Treinadas</dt>
                <dd>{[...new Set([...originSkills, ...final.trained])].map(skillName).join(', ') || '—'}</dd>
              </dl>
              {!allOk && (
                <ul className="wizard-problems">
                  {problems.flatMap((p, i) => p.map((msg) => <li key={`${i}-${msg}`}>{STEPS[i]}: {msg}</li>))}
                </ul>
              )}
              <button type="button" className="primary wizard-finish" disabled={!allOk} onClick={finish}>
                Concluir personagem
              </button>
              <p className="muted tiny">Depois de concluir, a ficha abre no modo de edição e tudo pode ser ajustado.</p>
            </div>
          </div>
        )}
      </div>

      <footer className="wizard-foot">
        <button type="button" className="link" onClick={skip}>
          Pular e editar livremente
        </button>
        <span className="spacer" />
        {problems[step].length > 0 && step < 3 && <span className="muted small wizard-hint">{problems[step][0]}</span>}
        <button type="button" className="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          Voltar
        </button>
        {step < 3 && (
          <button type="button" className="primary" onClick={() => setStep((s) => s + 1)}>
            Próximo
          </button>
        )}
      </footer>
    </div>
  );
}

function OriginStep({ d, patch }: { d: Draft; patch(p: Partial<Draft>): void }) {
  const [filter, setFilter] = useState('');
  const books = useMemo(() => {
    const rank = (b: string) => (b.startsWith('OPRPG') ? '0' : b.startsWith('Sobrevivendo') ? '1' : `2${b}`);
    return [...new Set(OP1_ORIGINS.map((o) => bookOf(o.page)))].sort((x, y) => rank(x).localeCompare(rank(y)));
  }, []);
  const [book, setBook] = useState<string>('');
  const selected = findOrigin(d.originId);
  const custom = !d.originId;
  const q = filter.trim().toLowerCase();
  const list = OP1_ORIGINS.filter((o) => (!book || bookOf(o.page) === book) && (!q || o.name.toLowerCase().includes(q)));

  return (
    <div className="wizard-cols">
      <div className="stack">
        <div className="wizard-intro">
          <h3>Origem</h3>
          <p>O que o personagem fazia antes do paranormal. A origem dá <strong>duas perícias treinadas</strong> e um <strong>poder</strong>.</p>
        </div>
        <input className="txt" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar origem" />
        <div className="row wrap">
          <button type="button" className={`chip${!book ? ' active' : ''}`} onClick={() => setBook('')}>
            Todas
          </button>
          {books.map((b) => (
            <button key={b} type="button" className={`chip${book === b ? ' active' : ''}`} onClick={() => setBook(b)}>
              {b}
            </button>
          ))}
        </div>
        <div className="wizard-origin-list">
          <button type="button" className={`wizard-origin${custom ? ' active' : ''}`} onClick={() => patch({ originId: '' })}>
            <strong>Sua origem</strong>
            <span className="muted small">Crie uma com o mestre</span>
          </button>
          {list.map((o) => (
            <button key={o.id} type="button" className={`wizard-origin${d.originId === o.id ? ' active' : ''}`} onClick={() => patch({ originId: o.id })}>
              <strong>{o.name}</strong>
              <span className="muted small">{o.skills.length ? o.skills.map(skillName).join(', ') : o.skillsNote || 'Perícias à escolha do mestre'}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="wizard-summary">
        {selected ? (
          <>
            <h4>{selected.name}</h4>
            <p className="small">
              <span className="accent">Perícias:</span>{' '}
              {selected.skills.length ? selected.skills.map(skillName).join(' e ') : selected.skillsNote || 'à escolha do mestre'}
            </p>
            <p className="small">
              <span className="accent">{selected.power.name}.</span> {selected.power.summary}
            </p>
            <p className="muted tiny">Resumo não oficial · {selected.page}</p>
          </>
        ) : (
          <div className="stack">
            <h4>Sua origem</h4>
            <label>
              Nome da origem
              <Txt value={d.custom.name} onChange={(v) => patch({ custom: { ...d.custom, name: v } })} maxLength={80} />
            </label>
            <div className="row">
              {[0, 1].map((i) => (
                <label key={i} className="grow">
                  Perícia {i + 1}
                  <select
                    value={d.custom.skills[i]}
                    onChange={(e) => {
                      const skills = [...d.custom.skills] as [string, string];
                      skills[i] = e.target.value;
                      patch({ custom: { ...d.custom, skills } });
                    }}
                  >
                    <option value="">—</option>
                    {OP1_SKILLS.filter((s) => s.id === d.custom.skills[i] || !d.custom.skills.includes(s.id)).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <label>
              Poder da origem
              <Txt value={d.custom.power} onChange={(v) => patch({ custom: { ...d.custom, power: v } })} maxLength={120} />
            </label>
            <Area value={d.custom.powerText} onChange={(v) => patch({ custom: { ...d.custom, powerText: v } })} placeholder="O que o poder faz" rows={3} />
          </div>
        )}
      </div>
    </div>
  );
}
