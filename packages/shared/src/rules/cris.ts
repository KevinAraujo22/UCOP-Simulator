/**
 * Importação de fichas do C.R.I.S. (crisordemparanormal.com), que deixa de existir em 23/12/2026.
 *
 * Recebe o documento cru do banco deles (formato REST do Firestore), ao vivo ou de um arquivo
 * gerado por `salvar-cris.html`, e devolve uma ficha de Ordem 1. Os valores finais (PV, Defesa,
 * perícias…) saem iguais aos do C.R.I.S.: o que os bônus automáticos daqui não explicam entra
 * como ajuste manual.
 *
 * Nomes que existem no catálogo viram referência ao catálogo, sem copiar o texto de lá;
 * o resto mantém o texto da própria ficha.
 */
import {
  OP1_CLASS_POWERS,
  OP1_ITEMS,
  OP1_ORIGINS,
  OP1_PARANORMAL_POWERS,
  OP1_RITUALS,
  OP1_TRAILS,
  op1ClassFeatures,
} from '../catalog';
import { OP1_SKILLS, type Op1Attr, type Op1ClassId } from './systems';
import { op1Derive, op1SheetSchema, type Op1SheetData } from './sheets';

export const CRIS_BACKUP_FORMAT = 'ucop-backup-cris';

export interface CrisDoc {
  /** ".../documents/characters/<id>" */
  name: string;
  fields?: Record<string, unknown>;
}

export interface CrisBackup {
  formato: typeof CRIS_BACKUP_FORMAT;
  versao: number;
  salvoEm: string;
  fichas: CrisDoc[];
  /** Endereço original → data URL. */
  imagens?: Record<string, string>;
}

export interface CrisCharacter {
  /** Id do personagem aqui: o mesmo documento não é importado duas vezes. */
  id: string;
  name: string;
  data: Op1SheetData;
  /** Endereço ou data URL do retrato original (quem chama reduz e grava em `data.portrait`). */
  portrait: string;
  /** O que não veio igual. */
  warnings: string[];
}

export function isCrisBackup(raw: unknown): raw is CrisBackup {
  const r = raw as Partial<CrisBackup> | null;
  return !!r && r.formato === CRIS_BACKUP_FORMAT && Array.isArray(r.fichas);
}

/** Id do agente a partir do link (ou do próprio id). */
export function crisAgentId(input: string): string | null {
  const m =
    /agente\/(?:stream\/(?:(?:pv|san|pe)\/)?)?([A-Za-z0-9_-]{10,})/.exec(input) ?? /^\s*([A-Za-z0-9_-]{15,})\s*$/.exec(input);
  return m?.[1] ?? null;
}

// ---------------------------------------------------------------------------
// Leitura dos valores
// ---------------------------------------------------------------------------
type Obj = Record<string, unknown>;

/** Valor tipado do Firestore → valor comum. */
export function decodeFirestore(v: unknown): unknown {
  const x = (v ?? {}) as Obj;
  if ('stringValue' in x) return x.stringValue;
  if ('integerValue' in x) return Number(x.integerValue);
  if ('doubleValue' in x) return Number(x.doubleValue);
  if ('booleanValue' in x) return x.booleanValue;
  if ('timestampValue' in x) return x.timestampValue;
  if ('arrayValue' in x) return (((x.arrayValue as Obj).values as unknown[]) ?? []).map(decodeFirestore);
  if ('mapValue' in x) return decodeFields((x.mapValue as Obj).fields as Obj | undefined);
  return null;
}

const decodeFields = (fields: Obj | undefined): Obj =>
  Object.fromEntries(Object.entries(fields ?? {}).map(([k, v]) => [k, decodeFirestore(v)]));

const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const num = (v: unknown, def = 0): number => {
  const n = typeof v === 'number' ? v : parseFloat(str(v).replace(',', '.'));
  return Number.isFinite(n) ? n : def;
};
const whole = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v)));

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** O C.R.I.S. guarda textos em HTML; aqui é texto simples. */
export function htmlToText(v: unknown): string {
  return str(v)
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '• ')
    .replace(/<\/\s*(p|li|div|h\d)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (all, e: string) => {
      if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? all;
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : all;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** "NEX 10% - Casca Grossa" e "Origem - Mutação" são "Casca Grossa" e "Mutação". */
const powerName = (v: unknown) => str(v).replace(/^(NEX\s*\d+\s*%\s*[-–—:]?|(Origem|Trilha|Classe)\s*[-–—:])\s*/i, '');

const byName = <T extends { name: string }>(items: T[]) => new Map(items.map((x) => [norm(x.name), x]));

const ROMAN: Record<string, number> = { '0': 0, i: 1, ii: 2, iii: 3, iv: 4 };
const category = (v: unknown) => ROMAN[str(v).toLowerCase()] ?? whole(num(v), 0, 4);

const ITEM_KINDS: Record<string, Op1SheetData['inventory']['items'][number]['kind']> = {
  weapon: 'arma',
  ammunition: 'municao',
  protection: 'protecao',
  misc: 'geral',
  cursedItem: 'amaldicoado',
};

const ATTRS: [Op1Attr, string][] = [
  ['agi', 'dex'],
  ['for', 'str'],
  ['int', 'int'],
  ['pre', 'pre'],
  ['vig', 'con'],
];
const DAMAGE_ATTR: Record<string, Op1Attr> = { forca: 'for', agilidade: 'agi', intelecto: 'int', presenca: 'pre', vigor: 'vig' };

const criticalText = (range: unknown, mult: unknown) => {
  const r = whole(num(range, 20), 1, 20);
  const m = whole(num(mult, 2), 1, 10);
  return `${r < 20 ? `${r}/` : ''}x${m}`;
};

// ---------------------------------------------------------------------------
// Conversão
// ---------------------------------------------------------------------------
export function convertCrisDoc(doc: CrisDoc): CrisCharacter {
  const c = decodeFields(doc.fields as Obj | undefined);
  const docId = doc.name.split('/').pop() ?? '';
  const warnings: string[] = [];
  let cut = false;
  const clip = (s: string, max: number) => {
    if (s.length > max) cut = true;
    return s.slice(0, max);
  };
  const first200 = <T>(items: T[]) => {
    if (items.length > 200) cut = true;
    return items.slice(0, 200);
  };
  let serial = 0;
  const newId = () => `cris-${++serial}`;

  // ---- classe e progressão
  const className = str(c.statsClass) || str(c.className);
  const known: Record<string, Op1ClassId> = {
    combatente: 'combatente',
    especialista: 'especialista',
    ocultista: 'ocultista',
    mundano: 'sobrevivente',
    sobrevivente: 'sobrevivente',
  };
  const classId = known[norm(className)] ?? 'combatente';
  if (!known[norm(className)]) warnings.push(`Classe "${className || '?'}" não reconhecida: entrou como Combatente.`);
  if (norm(className) === 'mundano') warnings.push('Personagem "Mundano" entrou como Sobrevivente de 1º estágio.');

  const byLevel = c.isNexLevelOn === true;
  const rawNex = whole(num(c.nex, 5), 0, 99);
  const nex = byLevel ? whole(num(c.nexString, rawNex), 0, 99) : rawNex;
  const xpLevel = byLevel ? (rawNex >= 99 ? 20 : whole(rawNex / 5, 1, 20)) : 0;
  const reached = classId === 'sobrevivente' ? 1 : byLevel ? xpLevel * 5 : nex;

  // ---- atributos
  const attrs = obj(c.attributes);
  const attributes = Object.fromEntries(ATTRS.map(([ours, theirs]) => [ours, whole(num(attrs[theirs], 1), 0, 7)])) as Record<
    Op1Attr,
    number
  >;

  // ---- origem
  const background = str(c.backgroundName);
  const origin = byName(OP1_ORIGINS).get(norm(background));

  // ---- habilidades e trilha
  const powers = list(c.powers);
  const powerNames = new Set(powers.map((p) => norm(powerName(p.name))));
  const trail = OP1_TRAILS.filter((t) => t.classId === classId)
    .map((t) => ({ t, hits: t.abilities.filter((a) => powerNames.has(norm(a.name))).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)[0]?.t;

  // Estas a ficha daqui mostra sozinha (classe, origem e trilha): não repetir.
  const automatic = new Set(
    [
      ...op1ClassFeatures(classId, reached),
      ...(origin ? [origin.power] : []),
      ...(trail ? trail.abilities.filter((a) => (a.nex ?? 0) <= reached) : []),
    ].map((a) => norm(a.name)),
  );
  const choosable = byName([...OP1_CLASS_POWERS.filter((p) => !p.group || p.group === classId), ...OP1_PARANORMAL_POWERS]);
  const anyPower = byName(OP1_CLASS_POWERS);
  const abilities = first200(
    powers
      .filter((p) => !automatic.has(norm(powerName(p.name))))
      .map((p) => {
        const key = norm(powerName(p.name));
        const match = choosable.get(key) ?? anyPower.get(key);
        return {
          id: newId(),
          name: clip(match?.name ?? str(p.name), 120),
          cost: clip(match?.cost ?? str(p.cost), 40),
          description: match ? '' : clip(htmlToText(p.description), 5000),
          ref: match?.id ?? '',
          affinity: false,
        };
      }),
  );

  // ---- rituais
  const ritualCatalog = byName(OP1_RITUALS);
  const rituals = first200(
    list(c.rituals).map((r) => {
      const match = ritualCatalog.get(norm(str(r.name)));
      const extra = [str(r.area) && `Área: ${str(r.area)}`, str(r.effect) && `Efeito: ${str(r.effect)}`].filter(Boolean);
      return {
        id: newId(),
        name: clip(str(r.name), 120),
        element: clip(str(r.element), 30),
        circle: whole(num(r.circle, 1), 1, 4),
        execution: clip(str(r.execution), 60),
        range: clip(str(r.range), 60),
        target: clip([str(r.target), ...extra].filter(Boolean).join(' · '), 120),
        duration: clip(str(r.duration), 60),
        resistance: clip(str(r.save) || str(r.resistance), 120),
        description: match ? match.summary : clip(htmlToText(r.description), 5000),
        discente: clip(htmlToText(r.discente ?? r.student), 5000),
        verdadeiro: clip(htmlToText(r.verdadeiro ?? r.trueForm), 5000),
        roll: match?.roll ?? '',
        ref: match?.id ?? '',
      };
    }),
  );

  // ---- inventário
  const itemCatalog = byName(OP1_ITEMS);
  const items: Op1SheetData['inventory']['items'] = [];
  // Espaço negativo (mochila) aumenta a capacidade em vez de ocupar.
  let extraLoad = 0;
  const addItem = (i: Obj, kind: Op1SheetData['inventory']['items'][number]['kind']) => {
    const name = str(i.name);
    extraLoad += Math.max(0, -num(i.slots, 1));
    const match = itemCatalog.get(norm(name));
    // Os números do C.R.I.S. já incluem as modificações: entram só como nomes, sem efeito
    // automático. A categoria guardada é a base (cada uma soma I).
    const mods = list(i.mods)
      .filter((m) => str(m.name))
      .slice(0, 20)
      .map((m) => ({
        id: newId(),
        ref: '',
        name: clip(str(m.name), 80),
        note: clip(
          [m.modType === 'curse' ? `Maldição${str(m.element) ? ` de ${str(m.element)}` : ''}` : 'Modificação', 'já somada nos valores do item']
            .join(', '),
          300,
        ),
      }));
    items.push({
      id: newId(),
      name: clip(name, 120),
      kind,
      category: Math.max(0, category(i.category) - mods.length),
      spaces: Math.min(20, Math.max(0, num(i.slots, 1))),
      details: clip(
        [str(i.proficiencie), str(i.type), str(i.handling), str(i.element), str(i.tag)].filter(Boolean).join(' · '),
        200,
      ),
      damage: kind === 'arma' ? clip(str(i.damage), 60) : '',
      critical: kind === 'arma' ? criticalText(i.criticalRange, i.criticalMult) : '',
      damageType: clip(str(i.damageType), 40),
      defense: whole(num(i.defense), 0, 50),
      description: match ? '' : clip(htmlToText(i.description), 5000),
      ref: match?.id ?? '',
      equipped: i.equipped === true,
      mods,
    });
  };
  for (const i of list(c.inventory)) {
    const kind = ITEM_KINDS[str(i.itemType)] ?? 'geral';
    addItem(i, kind);
    const ammo = obj(i.ammunition);
    if (str(ammo.name)) addItem(ammo, 'municao');
  }

  // ---- ataques
  const attacks = first200(
    list(c.attacks).map((a) => {
      const used = norm(str(a.skillUsed));
      const skill = used === 'pontaria' ? ('pontaria' as const) : ('luta' as const);
      const extras = [str(a.extraDamage), ...list(a.aditionalDamage).map((d) => str(d.value))].filter((e) => e && e !== '0');
      const attr = DAMAGE_ATTR[norm(str(a.damageAttribute))];
      const flat = attr ? attributes[attr] : 0;
      let damage = [str(a.damage), ...extras].filter(Boolean).join('+');
      if (damage && flat) damage += `+${flat}`;
      const notes = [
        used && used !== 'luta' && used !== 'pontaria' ? `No C.R.I.S. o teste usava ${str(a.skillUsed)}.` : '',
        flat ? `O dano já inclui ${str(a.damageAttribute)} (+${flat}).` : '',
        ...list(a.aditionalDamage).map((d) => `Dano extra: ${str(d.value)} ${str(d.damageType)}`),
      ].filter(Boolean);
      if (used && used !== 'luta' && used !== 'pontaria') warnings.push(`Ataque "${str(a.name)}" usava ${str(a.skillUsed)}: ficou com Luta.`);
      return {
        id: newId(),
        name: clip(str(a.name), 120),
        skill,
        attackBonus: whole(num(a.attackBonus), -50, 50),
        damage: clip(damage, 60),
        critical: criticalText(a.criticalRange, a.criticalMult),
        range: clip(str(a.range) === '-' ? '' : str(a.range), 40),
        damageType: clip(str(a.damageType) === '-' ? '' : str(a.damageType), 40),
        notes: clip(notes.join('\n'), 5000),
        itemId: '',
      };
    }),
  );

  // ---- textos
  const d = obj(c.description);
  const notes = [str(c.player) && `Jogador: ${str(c.player)}`, htmlToText(d.anotation)].filter(Boolean).join('\n\n');
  const listText = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean).join(', ') : '');
  const typed = Object.entries(obj(c.resistencias))
    .filter(([, v]) => str(v) && str(v) !== '0')
    .map(([k, v]) => `${k} ${str(v)}`)
    .join(', ');
  const resistances = [
    str(c.resistances),
    typed,
    listText(c.imunidades) && `Imunidades: ${listText(c.imunidades)}`,
    listText(c.vulnerabilidades) && `Vulnerabilidades: ${listText(c.vulnerabilidades)}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const determination = c.pdMode === true || c.isPdOn === true;
  const meters = num(c.movement, 9);

  // ---- perícias (graus)
  const skills: Op1SheetData['skills'] = {};
  const wanted = new Map<string, number>();
  for (const s of list(c.skills)) {
    const label = norm(str(s.name));
    const def = OP1_SKILLS.find((k) => label === norm(k.name) || label.startsWith(`${norm(k.name)} `));
    const training = whole(num(s.trainingDegree), 0, 15);
    const other = num(s.otherBonus);
    if (!def) {
      if (training || other) warnings.push(`Perícia "${str(s.name)}" não existe aqui (treino ${training}, outros ${other}).`);
      continue;
    }
    const step = (training >= 15 ? 15 : training >= 10 ? 10 : training >= 5 ? 5 : 0) as 0 | 5 | 10 | 15;
    skills[def.id] = { training: step, other: 0 };
    wanted.set(def.id, step + other);
  }

  const data: Op1SheetData = op1SheetSchema.parse({
    creating: false,
    origin: clip(background, 80),
    originId: origin?.id ?? '',
    classId,
    trail: trail?.name ?? '',
    trailId: trail?.id ?? '',
    nex,
    stage: 1,
    xpLevel,
    determination: determination ? true : undefined,
    attributes,
    movement: `${meters}m / ${Math.round(meters / 1.5)}q`,
    protection: clip(str(c.currentProtection), 120),
    resistances: clip(resistances, 300),
    proficiencies: clip(str(c.proficiencies), 300),
    skills,
    attacks,
    abilities,
    rituals,
    inventory: { prestige: whole(num(c.prestigePoints), 0, 99999), items: first200(items) },
    description: {
      notes: clip(notes, 5000),
      appearance: clip(htmlToText(d.physical), 5000),
      personality: clip(htmlToText(d.personal), 5000),
      history: clip(htmlToText(d.history), 5000),
      objective: clip(htmlToText(d.goal), 5000),
    },
  });

  // ---- ajustes: o que os bônus daqui não explicam vira ajuste manual
  const before = op1Derive(data);
  const gap = (theirs: unknown, ours: number, limit: number) =>
    theirs === undefined || theirs === null || theirs === '' ? 0 : whole(num(theirs, ours) - ours, -limit, limit);
  data.bonus.pv = gap(c.maxPv || undefined, before.pvMax, 999);
  data.bonus.pe = gap(c.maxPe || undefined, before.peMax, 999);
  data.bonus.san = gap(c.maxSan || undefined, before.sanMax, 999);
  data.bonus.pd = gap(c.maxPd || undefined, before.pdMax, 999);
  data.bonus.peLimit = gap(num(c.peTurn) || undefined, before.peLimit, 20);
  data.bonus.load = whole(gap(c.maxLoad || undefined, before.loadMax, 50) + extraLoad, -50, 50);
  data.bonus.ritualDt = gap(c.ritualsDc || undefined, op1Derive(data).ritualDt, 20);

  const mid = op1Derive(data);
  // A sobrecarga continua valendo aqui, então fica fora da conta do ajuste.
  const penalty = mid.overloaded ? 5 : 0;
  const crisDefense = 10 + attributes.agi + num(c.protectionDefense) + num(c.bonusDefense);
  data.defense.other = whole(crisDefense - (mid.defense + penalty), -50, 50);
  for (const [id, total] of wanted) {
    const load = OP1_SKILLS.find((k) => k.id === id)?.load ? penalty : 0;
    data.skills[id].other = whole(total - (mid.skillBonus[id] + load), -50, 50);
  }

  const max = op1Derive(data);
  const current = (v: unknown, fallback: number) => ({ current: whole(num(v, fallback), -999, 9999) });
  data.pv = current(c.currentPv, max.pvMax);
  data.pe = current(c.currentPe, max.peMax);
  data.san = current(c.currentSan, max.sanMax);
  data.pd = current(c.currentPd, max.pdMax);

  if (max.overloaded) {
    warnings.push(
      `Sobrecarregado (${max.loadUsed}/${max.loadMax} espaços): aqui a Defesa fica ${max.defense} e as perícias de carga perdem 5. ` +
        `No C.R.I.S. a Defesa era ${crisDefense}.`,
    );
  }
  if (cut) warnings.push('Alguns textos ou listas passavam do limite e foram cortados. Guarde o arquivo de backup.');

  return {
    id: `cris-${docId}`.replace(/[^\w-]/g, '').slice(0, 64),
    name: str(c.name).slice(0, 80) || 'Sem nome',
    data,
    portrait: str(c.sheetPictureURL),
    warnings,
  };
}
