import type { Effects } from './types';

/** Soma dois conjuntos de efeitos. */
export function addEffects(a: Effects, b: Effects): Effects {
  const out: Effects = { ...a };
  for (const key of ['pv', 'pe', 'san', 'pd', 'defense', 'saves', 'peLimit', 'ritualDt', 'load'] as const) {
    if (b[key]) out[key] = (out[key] ?? 0) + b[key]!;
  }
  if (b.skills) {
    out.skills = { ...(out.skills ?? {}) };
    for (const [k, v] of Object.entries(b.skills)) out.skills[k] = (out.skills[k] ?? 0) + v;
  }
  return out;
}
