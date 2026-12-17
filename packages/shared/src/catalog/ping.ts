import type { PingInput, PingRollDetail } from '../rules/dice';
import { findAbility, findRitual, op1ClassFeatures } from './index';
import { OP1_CLASSES } from '../rules/systems';

interface Item {
  id: string;
  name: string;
  cost?: string;
  description?: string;
  ref?: string;
  circle?: number;
  element?: string;
}

/** Monta o cartão de lembrete a partir do que está na ficha (e no catálogo). Devolve null se não achar. */
export function buildPing(sheet: { data: unknown }, req: PingInput): { label: string; detail: PingRollDetail } | null {
  const data = (sheet.data ?? {}) as { abilities?: Item[]; rituals?: Item[]; classId?: keyof typeof OP1_CLASSES };
  if (req.kind === 'catalog') {
    // Habilidades de classe automáticas não ficam no índice geral: procura nas da classe da ficha.
    const a = findAbility(req.itemId) ?? (data.classId && OP1_CLASSES[data.classId] ? op1ClassFeatures(data.classId, 1000).find((f) => f.id === req.itemId) : undefined);
    if (!a) return null;
    return { label: a.name, detail: { type: 'ping', kind: 'habilidade', name: a.name, tag: a.group ?? a.kind, cost: a.cost ?? '', summary: a.summary, note: '', page: a.page, total: 0 } };
  }
  if (req.kind === 'ability') {
    const item = data.abilities?.find((x) => x.id === req.itemId);
    if (!item) return null;
    const cat = item.ref ? findAbility(item.ref) : undefined;
    return {
      label: item.name,
      detail: { type: 'ping', kind: 'habilidade', name: item.name, tag: cat ? (cat.kind === 'paranormal' ? `Paranormal · ${cat.group}` : (cat.group ?? 'Habilidade')) : 'Habilidade', cost: item.cost ?? '', summary: cat?.summary ?? '', note: item.description ?? '', page: cat?.page ?? '', total: 0 },
    };
  }
  const item = data.rituals?.find((x) => x.id === req.itemId);
  if (!item) return null;
  const cat = item.ref ? findRitual(item.ref) : undefined;
  return {
    label: item.name,
    detail: {
      type: 'ping',
      kind: 'ritual',
      name: item.name,
      tag: `${item.element ?? ''} · ${item.circle ?? '?'}º círculo`.replace(/^ · /, ''),
      cost: item.cost ?? '',
      summary: cat?.summary ?? '',
      note: item.description ?? '',
      page: cat?.page ?? '',
      total: 0,
    },
  };
}
