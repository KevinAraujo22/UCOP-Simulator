import { OP1_CLASS_POWERS as BASE_CLASS_POWERS, OP1_TRAILS as BASE_TRAILS, op1ClassFeatures } from './op1/classes';
import { OP1_ITEMS as BASE_ITEMS } from './op1/items';
import { OP1_ORIGINS as BASE_ORIGINS } from './op1/origins';
import { OP1_PARANORMAL_POWERS as BASE_PARANORMAL } from './op1/paranormal';
import { OP1_RITUALS as BASE_RITUALS } from './op1/rituals';
import { addEffects } from './effects';
import { OP1_BASE_MODS, type CatalogMod } from './op1/mods';
import { SAH_CLASS_POWERS, SAH_GENERAL_POWERS, SAH_ORIGINS, SAH_TRAILS } from './op1/sah';
import { SAH_ITEMS, SAH_MODS, SAH_PARANORMAL_POWERS, SAH_RITUALS } from './op1/sah-gear';
import { AS_CLASS_POWERS, AS_ITEMS, AS_MODS, AS_ORIGINS, AS_PARANORMAL_POWERS, AS_RITUALS, AS_TRAILS } from './op1/as';
import type { CatalogAbility, CatalogItem, CatalogOrigin, CatalogRitual, CatalogTrail, Effects } from './types';

export * from './types';
export * from './ping';
export * from './threats';
export * from './op1/mods';
export * from './op1/item-stats';
export { addEffects };
export { op1ClassFeatures };

const byName = <T extends { name: string }>(list: T[]) => list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

/** Catálogo completo: livro básico + suplementos (Sobrevivendo ao Horror, Arquivos Secretos). */
export const OP1_ORIGINS: CatalogOrigin[] = byName([...BASE_ORIGINS, ...SAH_ORIGINS, ...AS_ORIGINS]);
export const OP1_CLASS_POWERS: CatalogAbility[] = [...BASE_CLASS_POWERS, ...SAH_CLASS_POWERS, ...SAH_GENERAL_POWERS, ...AS_CLASS_POWERS];
export const OP1_TRAILS: CatalogTrail[] = [...BASE_TRAILS, ...SAH_TRAILS, ...AS_TRAILS];
export const OP1_PARANORMAL_POWERS: CatalogAbility[] = [...BASE_PARANORMAL, ...SAH_PARANORMAL_POWERS, ...AS_PARANORMAL_POWERS];
export const OP1_RITUALS: CatalogRitual[] = byName([...BASE_RITUALS, ...SAH_RITUALS, ...AS_RITUALS]);
export const OP1_ITEMS: CatalogItem[] = [...BASE_ITEMS, ...SAH_ITEMS, ...AS_ITEMS];
export const OP1_MODS: CatalogMod[] = [...OP1_BASE_MODS, ...SAH_MODS, ...AS_MODS];

/** Custo base em PE de um ritual por círculo (1º = 1, 2º = 3, 3º = 6, 4º = 10). */
export const RITUAL_BASE_COST = [0, 1, 3, 6, 10] as const;

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));

const ABILITIES = byId<CatalogAbility>([
  ...OP1_CLASS_POWERS,
  ...OP1_PARANORMAL_POWERS,
  ...OP1_ORIGINS.map((o) => o.power),
  ...OP1_TRAILS.flatMap((t) => t.abilities),
]);
const RITUALS = byId<CatalogRitual>(OP1_RITUALS);
const ITEMS = byId<CatalogItem>(OP1_ITEMS);
const ORIGINS = byId<CatalogOrigin>(OP1_ORIGINS);
const TRAILS = byId<CatalogTrail>(OP1_TRAILS);
const MODS = byId<CatalogMod>(OP1_MODS);

export const findAbility = (id: string) => (id ? ABILITIES.get(id) : undefined);
export const findRitual = (id: string) => (id ? RITUALS.get(id) : undefined);
export const findItem = (id: string) => (id ? ITEMS.get(id) : undefined);
export const findOrigin = (id: string) => (id ? ORIGINS.get(id) : undefined);
export const findTrail = (id: string) => (id ? TRAILS.get(id) : undefined);
export const findMod = (id: string) => (id ? MODS.get(id) : undefined);

/** Descreve um conjunto de efeitos em texto curto (para o detalhamento na ficha). */
export function describeEffects(e: Effects): string {
  const parts: string[] = [];
  const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  if (e.pv) parts.push(`${sign(e.pv)} PV`);
  if (e.pe) parts.push(`${sign(e.pe)} PE`);
  if (e.san) parts.push(`${sign(e.san)} SAN`);
  if (e.pd) parts.push(`${sign(e.pd)} PD`);
  if (e.defense) parts.push(`${sign(e.defense)} Defesa`);
  if (e.saves) parts.push(`${sign(e.saves)} resistências`);
  if (e.peLimit) parts.push(`${sign(e.peLimit)} limite`);
  if (e.ritualDt) parts.push(`${sign(e.ritualDt)} DT rituais`);
  if (e.load) parts.push(`${sign(e.load)} carga`);
  for (const [k, v] of Object.entries(e.skills ?? {})) parts.push(`${sign(v)} ${k}`);
  return parts.join(', ');
}
