import { addEffects } from '../effects';
import type { CatalogMod, ModTarget } from './mods';
import type { Effects } from '../types';

/** Forma mínima de um item da ficha usada nos cálculos. */
export interface ModdableItem {
  kind: string;
  name: string;
  category: number;
  spaces: number;
  details: string;
  damage: string;
  critical: string;
  defense: number;
  mods: { ref: string; name: string }[];
}

export interface ItemStats {
  /** Categoria final (base + modificações + maldições), limitada a IV. */
  category: number;
  spaces: number;
  defense: number;
  attackBonus: number;
  /** Expressão de dano final (ex.: "3d6+2+1d8"). */
  damage: string;
  critical: string;
  /** Categorias de alcance acrescentadas (mira telescópica, predadora). */
  rangeSteps: number;
  /** Efeitos na ficha das modificações (enquanto equipado). */
  effects: Effects;
  /** Elementos das maldições presentes (para o "preço da maldição"). */
  curses: string[];
  /** Partes do dano, para multiplicar só o que o crítico multiplica. */
  damageParts: DamageParts;
}

export interface DamageParts {
  /** Dados da arma (já com dados extras de modificações como Calibre Grosso). */
  dice: string;
  flat: number;
  extra: { expr: string; multiplied: boolean }[];
}

/** "19/x3" → margem 19, multiplicador 3. Sem margem = 20; sem multiplicador = x2. */
export function parseCritical(crit: string): { margin: number; multiplier: number } {
  const m = /^\s*(\d{1,2})?\s*\/?\s*(?:x(\d+))?\s*$/i.exec(crit || '');
  const margin = Math.min(20, Math.max(2, Number(m?.[1]) || 20));
  const multiplier = Math.max(2, Number(m?.[2]) || 2);
  return { margin, multiplier };
}

/** Multiplica a quantidade de dados do primeiro termo "XdY" (2d6 ×3 → 6d6). */
function multiplyFirstDice(expr: string, mult: number): string {
  return expr.replace(/(\d*)d(\d+)/i, (_, c: string, s: string) => `${(Number(c) || 1) * mult}d${s}`);
}

/**
 * Dano de um acerto crítico (OPRPG): multiplica os dados da arma; bônus numéricos e
 * dados extras não são multiplicados, exceto os que dizem o contrário (Lancinante).
 */
export function op1CritDamage(source: DamageParts | string, mult: number): string {
  if (typeof source === 'string') {
    // Ataque digitado à mão: o primeiro termo de dados é o da arma.
    const expr = source.split('/')[0].trim();
    return expr ? multiplyFirstDice(expr, mult) : '';
  }
  if (!source.dice) return '';
  let out = multiplyFirstDice(source.dice, mult);
  if (source.flat) out += `${source.flat > 0 ? '+' : ''}${source.flat}`;
  for (const e of source.extra) out += `+${e.multiplied ? multiplyFirstDice(e.expr, mult) : e.expr}`;
  return out;
}

/** Tipos de modificação que cabem num item, conforme o tipo e os detalhes dele. */
export function itemModTargets(item: Pick<ModdableItem, 'kind' | 'details' | 'name'>): ModTarget[] {
  const d = `${item.details} ${item.name}`.toLowerCase();
  switch (item.kind) {
    case 'arma': {
      const fire = /fogo|pesada|bal[ií]stic/.test(d);
      return ['arma', fire ? 'fogo' : 'cac'];
    }
    case 'municao':
      return ['municao'];
    case 'protecao': {
      const out: ModTarget[] = ['protecao'];
      if (/pesad|escudo/.test(d)) out.push('protecao-pesada');
      else out.push('protecao-leve');
      return out;
    }
    case 'geral':
    case 'amaldicoado':
      if (/granada|explosivo|dinamite/.test(d)) return ['granada'];
      if (/medicamento|cicatrizante/.test(d)) return ['medicamento'];
      return ['acessorio'];
    default:
      return [];
  }
}

export function modFits(mod: CatalogMod, targets: ModTarget[]): boolean {
  return mod.targets.some((t) => targets.includes(t));
}

/** Soma N dados a cada termo "XdY" principal da expressão ("2d6" → "3d6"; "1d8/1d10" → "2d8/2d10"). */
function addDice(expr: string, n: number): string {
  if (!n) return expr;
  return expr
    .split('/')
    .map((part) => part.replace(/(\d*)d(\d+)/i, (_, c: string, s: string) => `${(Number(c) || 1) + n}d${s}`))
    .join('/');
}

/** Crítico no formato "19/x3", "x2", "18": aplica margem e multiplicador. */
function adjustCritical(crit: string, threat: number, double: boolean, mult: number): string {
  if (!threat && !double && !mult) return crit;
  const m = /^\s*(\d{1,2})?\s*\/?\s*(?:x(\d))?\s*$/i.exec(crit || '');
  let margin = Number(m?.[1]) || 20;
  let multiplier = Number(m?.[2]) || 2;
  if (double) margin = 20 - (21 - margin) * 2 + 1;
  margin = Math.max(2, margin - threat);
  multiplier += mult;
  return `${margin < 20 ? `${margin}/` : ''}x${multiplier}`;
}

export function op1ItemStats(item: ModdableItem, resolve: (ref: string) => CatalogMod | undefined): ItemStats {
  const seen = new Set<string>();
  let attack = 0;
  let flat = 0;
  let dice = 0;
  const extra: { expr: string; multiplied: boolean }[] = [];
  let threat = 0;
  let threatDouble = false;
  let critMult = 0;
  let defense = item.defense;
  let spaces = item.spaces;
  let rangeSteps = 0;
  let effects: Effects = {};
  let mods = 0;
  const curses: string[] = [];

  for (const entry of item.mods) {
    const mod = resolve(entry.ref);
    const key = mod?.id ?? entry.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue; // iguais não acumulam
    seen.add(key);
    if (mod?.element) curses.push(mod.element);
    else mods++;
    const fx = mod?.item;
    if (fx) {
      attack += fx.attack ?? 0;
      flat += fx.damage ?? 0;
      dice += fx.damageDice ?? 0;
      if (fx.extraDamage) extra.push({ expr: fx.extraDamage, multiplied: !!fx.extraMultiplied });
      threat += fx.threat ?? 0;
      threatDouble ||= !!fx.threatDouble;
      critMult += fx.critMult ?? 0;
      defense += fx.defense ?? 0;
      spaces += fx.spaces ?? 0;
      if (fx.range) rangeSteps++;
    }
    if (mod?.effects) effects = addEffects(effects, mod.effects);
  }
  // Predadora também aumenta o alcance de armas de ataque à distância.
  if (threatDouble && item.kind === 'arma' && !/corpo a corpo/i.test(item.details)) rangeSteps++;

  const curseCost = curses.length ? 2 + (curses.length - 1) : 0;
  let damage = addDice(item.damage, dice);
  // Para rolar, fica só a primeira opção de "1d8/1d10" (uma mão).
  const weaponDice = damage ? damage.split('/')[0] : '';
  if (damage) {
    damage = weaponDice;
    if (flat) damage += `${flat > 0 ? '+' : ''}${flat}`;
    for (const e of extra) damage += `+${e.expr}`;
  }
  return {
    category: Math.min(4, item.category + mods + curseCost),
    spaces: Math.max(0, spaces),
    defense,
    attackBonus: attack,
    damage,
    critical: adjustCritical(item.critical, threat, threatDouble, critMult),
    rangeSteps,
    effects,
    curses,
    damageParts: { dice: weaponDice, flat, extra },
  };
}

const RANGES = ['Adjacente', 'Curto', 'Médio', 'Longo', 'Extremo'];
/** Sobe o alcance N categorias ("Curto" → "Médio"). */
export function stepRange(range: string, steps: number): string {
  if (!steps) return range;
  const i = RANGES.findIndex((r) => r.toLowerCase() === range.trim().toLowerCase());
  if (i === -1) return range;
  return RANGES[Math.min(RANGES.length - 1, i + steps)];
}
