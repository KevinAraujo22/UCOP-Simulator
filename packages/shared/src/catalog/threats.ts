// Bestiário: ameaças dos livros que o mestre arrasta para o mapa.
import type { CreatureAction } from '../rules/sheets';
import { OP1_THREAT_ENTRIES } from './op1/threats';

export interface ThreatEntry {
  id: string;
  name: string;
  vd: number;
  type: 'Criatura' | 'Relíquia' | 'Pessoa' | 'Animal';
  size: string;
  /** Elemento principal primeiro. */
  elements: string[];
  /** Livro e página com o texto completo. */
  source: string;
  presence: { dt: number; damage: string; immunity: string };
  senses: string;
  perception: string;
  initiative: string;
  defense: number;
  saves: { fortitude: string; reflexos: string; vontade: string };
  pv: number;
  attributes: { agi: number; for: number; int: number; pre: number; vig: number };
  movement: string;
  resistances: string;
  vulnerabilities: string;
  immunities: string;
  skills: { name: string; roll: string }[];
  actions: Pick<CreatureAction, 'kind' | 'name' | 'test' | 'damage' | 'damageType'>[];
}

export const THREATS: readonly ThreatEntry[] = OP1_THREAT_ENTRIES;
const BY_ID = new Map(THREATS.map((t) => [t.id, t]));
export const findThreat = (id: string) => (id ? BY_ID.get(id) : undefined);

/** Lado do token em quadrados de 1,5 m, pelo tamanho escrito na ficha ("Criatura Grande"). */
export function tokenSizeFor(size: string): number {
  if (/colossal/i.test(size)) return 6;
  if (/enorme/i.test(size)) return 3;
  if (/grande/i.test(size)) return 2;
  return 1;
}

/** Dados de uma ficha de criatura nova, copiados da ameaça (ainda passam pelo schema). */
export function threatSheetData(t: ThreatEntry) {
  return {
    threatId: t.id,
    element: t.elements.join(' / '),
    vd: t.vd,
    size: `${t.type} ${t.size}`,
    presence: t.presence,
    senses: t.senses,
    perception: t.perception,
    initiative: t.initiative,
    defense: t.defense,
    saves: t.saves,
    pv: { current: t.pv, max: t.pv },
    attributes: t.attributes,
    movement: t.movement,
    resistances: t.resistances,
    vulnerabilities: t.vulnerabilities,
    immunities: t.immunities,
    skills: t.skills.map((s, i) => ({ id: `s${i}`, ...s })),
    actions: t.actions.map((a, i) => ({ id: `a${i}`, ...a })),
    notes: `Ficha resumida (só números). Descrições e habilidades completas: ${t.source}.`,
  };
}
