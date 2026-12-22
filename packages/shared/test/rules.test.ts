import { describe, expect, it } from 'vitest';
import {
  newSheetData,
  op1AttributeBudget,
  op1CritDamage,
  op1Derive,
  op1FreeSkillCount,
  op1SheetSchema,
  op1TestExpression,
  op1UsesDetermination,
  parseCritical,
  parseDiceExpression,
  rollExpression,
  rollOp2,
  resizeTokenBox,
  rulerDistance,
  type Op1SheetData,
} from '../src';

const sheet = (input: Record<string, unknown> = {}) => op1SheetSchema.parse(input);
/** Dados com resultado combinado, para rolagens previsíveis. */
const fixed = (...values: number[]) => {
  let i = 0;
  return () => values[i++];
};

describe('Ordem 1: valores calculados', () => {
  it('combatente em NEX 5% com atributos 1', () => {
    const d = op1Derive(sheet({ classId: 'combatente', nex: 5 }));
    expect(d).toMatchObject({ pvMax: 21, peMax: 3, sanMax: 12, defense: 11, peLimit: 1 });
  });

  it('sobe PV, PE e SAN a cada 5% de NEX', () => {
    const d = op1Derive(sheet({ classId: 'ocultista', nex: 15 }));
    expect(d).toMatchObject({ levels: 2, pvMax: 19, peMax: 15, sanMax: 30, peLimit: 3 });
  });

  it('a perícia soma o treino e o ajuste manual', () => {
    const d = op1Derive(sheet({ skills: { luta: { training: 10, other: 2 } } }));
    expect(d.skillBonus.luta).toBe(12);
  });

  it('ficha nova começa com os recursos cheios', () => {
    const data = newSheetData('op1') as Op1SheetData;
    const d = op1Derive(data);
    expect([data.pv.current, data.pe.current, data.san.current, data.pd.current]).toEqual([d.pvMax, d.peMax, d.sanMax, d.pdMax]);
  });
});

describe('regra de Determinação', () => {
  it('segue o padrão da mesa quando a ficha não escolheu', () => {
    expect(op1UsesDetermination(sheet(), true)).toBe(true);
    expect(op1UsesDetermination(sheet(), false)).toBe(false);
  });

  it('a escolha da ficha vale mais que a da mesa', () => {
    expect(op1UsesDetermination(sheet({ determination: false }), true)).toBe(false);
    expect(op1UsesDetermination(sheet({ determination: true }), false)).toBe(true);
  });
});

describe('criação de personagem', () => {
  it('um atributo em 0 dá um ponto extra', () => {
    expect(op1AttributeBudget({ agi: 0, for: 3, int: 1, pre: 2, vig: 2 }, 'combatente')).toMatchObject({ total: 5, spent: 4, left: 1 });
  });

  it('Intelecto aumenta as perícias livres', () => {
    expect(op1FreeSkillCount('especialista', 2, [])).toBe(9);
    expect(op1FreeSkillCount('ocultista', 1, ['vontade'])).toBe(5);
  });
});

describe('crítico', () => {
  it('lê margem e multiplicador', () => {
    expect(parseCritical('19/x3')).toEqual({ margin: 19, multiplier: 3 });
    expect(parseCritical('x3')).toEqual({ margin: 20, multiplier: 3 });
    expect(parseCritical('')).toEqual({ margin: 20, multiplier: 2 });
  });

  it('multiplica só os dados da arma, salvo quando o extra diz o contrário', () => {
    const extra = [
      { expr: '1d8', multiplied: false },
      { expr: '1d6', multiplied: true },
    ];
    expect(op1CritDamage({ dice: '1d10', flat: 2, extra }, 2)).toBe('2d10+2+1d8+2d6');
  });
});

describe('rolagens', () => {
  it('teste com atributo 0 rola dois dados e fica com o menor', () => {
    expect(op1TestExpression(0, 5)).toBe('2d20kl1+5');
    expect(rollExpression('2d20kl1+5', fixed(17, 4)).total).toBe(9);
  });

  it('entende a notação dos livros', () => {
    expect(rollExpression('3O+10', fixed(2, 19, 7)).total).toBe(29);
  });

  it('recusa expressão inválida', () => {
    expect(() => parseDiceExpression('abc')).toThrow();
    expect(() => parseDiceExpression('101d6')).toThrow();
  });

  it('Ordem 2: o dado de pavor anula resultados menores', () => {
    const r = rollOp2([6, 8], 6, fixed(4, 3, 7));
    expect(r.dice.map((x) => x.cancelled)).toEqual([true, false]);
    expect(r.total).toBe(7);
  });

  it('Ordem 2: par de 6 ou mais é sucesso crítico', () => {
    expect(rollOp2([8, 8], null, fixed(6, 6)).outcome).toBe('critical-success');
  });
});

describe('régua do mapa', () => {
  it('conta a diagonal como uma casa, a 1,5 m por casa', () => {
    expect(rulerDistance([0.5, 0.5], [3.5, 3.5])).toEqual({ cells: 3, meters: 4.5 });
    expect(rulerDistance([5.5, 2.5], [1.5, 3.5])).toEqual({ cells: 4, meters: 6 });
    expect(rulerDistance([2.5, 2.5], [2.5, 2.5])).toEqual({ cells: 0, meters: 0 });
  });
});

describe('redimensionar token', () => {
  const scene = { width: 20, height: 15 };
  const box = { x: 5, y: 5, size: 2 };
  it('mantém o canto oposto parado', () => {
    expect(resizeTokenBox(box, [1, 1], [9.2, 8], scene)).toEqual({ x: 5, y: 5, size: 4 });
    expect(resizeTokenBox(box, [-1, -1], [4.1, 6], scene)).toEqual({ x: 4, y: 4, size: 3 });
  });
  it('pelas laterais, cresce a partir do meio', () => {
    expect(resizeTokenBox(box, [1, 0], [9, 0], scene)).toEqual({ x: 5, y: 4, size: 4 });
  });
  it('respeita mínimo, máximo e as bordas do mapa', () => {
    expect(resizeTokenBox(box, [1, 1], [0, 0], scene)).toEqual({ x: 5, y: 5, size: 1 });
    expect(resizeTokenBox(box, [1, 1], [99, 99], scene)).toEqual({ x: 5, y: 5, size: 10 });
    expect(resizeTokenBox(box, [-1, -1], [-99, -99], scene)).toEqual({ x: 0, y: 0, size: 7 });
  });
});
