import { describe, expect, it } from 'vitest';
import { THREATS, threatSheetData, tokenSizeFor } from '../src/catalog/threats';
import { parseDiceExpression } from '../src/rules/dice';
import { creatureSheetSchema } from '../src/rules/sheets';

describe('bestiário', () => {
  it('tem ids únicos', () => {
    expect(new Set(THREATS.map((t) => t.id)).size).toBe(THREATS.length);
  });

  it('cada ameaça vira uma ficha válida, com rolagens que funcionam', () => {
    const broken: string[] = [];
    for (const t of THREATS) {
      const result = creatureSheetSchema.safeParse(threatSheetData(t));
      if (!result.success) {
        broken.push(`${t.name}: ${result.error.issues[0].path.join('.')} ${result.error.issues[0].message}`);
        continue;
      }
      const d = result.data;
      const rolls = [
        d.perception,
        d.initiative,
        d.presence.damage,
        ...Object.values(d.saves),
        ...d.skills.map((s) => s.roll),
        ...d.actions.flatMap((a) => [a.test, a.damage]),
      ];
      for (const expr of rolls.filter(Boolean)) {
        // Dano fixo (um número) não é rolagem.
        if (/^\d+$/.test(expr)) continue;
        try {
          parseDiceExpression(expr);
        } catch (e) {
          broken.push(`${t.name}: "${expr}" ${(e as Error).message}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it('o token segue o tamanho da criatura', () => {
    expect(['Criatura Médio', 'Criatura Grande', 'Criatura Enorme', 'Criatura Colossal'].map(tokenSizeFor)).toEqual([1, 2, 3, 6]);
  });
});
