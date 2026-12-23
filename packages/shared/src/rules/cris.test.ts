import { describe, expect, it } from 'vitest';
import { characterSchemaFor, op1Derive } from './sheets';
import { convertCrisDoc, crisAgentId, htmlToText, isCrisBackup } from './cris';

/** Valor comum → formato tipado do Firestore, como o C.R.I.S. devolve. */
const typed = (v: unknown): unknown => {
  if (v === null) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(typed) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, typed(x)])) } };
};
const doc = (fields: Record<string, unknown>) => ({
  name: 'projects/p/databases/(default)/documents/characters/AbCdEfGhIj1234567890',
  fields: (typed(fields) as { mapValue: { fields: Record<string, unknown> } }).mapValue.fields,
});

const agent = {
  name: 'Agente Teste',
  player: 'Fulana',
  statsClass: 'Combatente',
  nex: '40%',
  attributes: { str: 3, dex: 2, int: 1, con: 2, pre: 1 },
  backgroundName: 'Acadêmico',
  peTurn: '8',
  movement: 9,
  maxPv: 70,
  currentPv: 33,
  maxPe: 30,
  currentPe: 4,
  maxSan: 40,
  currentSan: 12,
  protectionDefense: 5,
  bonusDefense: 2,
  prestigePoints: 25,
  maxLoad: 15,
  skills: [
    { name: 'Luta', trainingDegree: '10', otherBonus: 2 },
    { name: 'Ciências', trainingDegree: '5', otherBonus: 0 },
    { name: 'Culinária', trainingDegree: '5', otherBonus: 0 },
  ],
  powers: [
    { name: 'Saber é Poder', description: '<p>texto da origem</p>' },
    { name: 'NEX 10% - Poder da Casa', description: '<p>Faz <b>algo</b> &amp; mais</p>' },
  ],
  rituals: [{ name: 'Decadência', circle: '1', element: 'Morte', save: 'Fortitude', description: '<p>x</p>' }],
  inventory: [
    { name: 'Proteção Caseira', itemType: 'protection', defense: 5, category: 'I', slots: 2, equipped: true },
    { name: 'Faca', itemType: 'weapon', damage: '1d4', criticalRange: 19, criticalMult: 2, category: '0', slots: '1' },
  ],
  attacks: [
    { name: 'Faca', attackBonus: 1, damage: '1d4', extraDamage: '0', criticalRange: 19, criticalMult: 2, skillUsed: 'Luta', damageAttribute: 'Força' },
  ],
  description: { anotation: 'nota', history: '<p>um</p><p>dois</p>' },
  sheetPictureURL: 'https://example.com/a.png',
};

describe('importação do C.R.I.S.', () => {
  const out = convertCrisDoc(doc(agent));
  const derived = op1Derive(out.data);

  it('mantém os valores finais da ficha original', () => {
    expect(derived.pvMax).toBe(70);
    expect(derived.peMax).toBe(30);
    expect(derived.sanMax).toBe(40);
    expect(derived.peLimit).toBe(8);
    expect(derived.defense).toBe(10 + 2 + 5 + 2);
    expect(derived.skillBonus.luta).toBe(12);
    expect(derived.skillBonus.ciencias).toBe(5);
    expect(derived.loadMax).toBe(15);
    expect([out.data.pv.current, out.data.pe.current, out.data.san.current]).toEqual([33, 4, 12]);
  });

  it('converte listas e textos', () => {
    expect(out.id).toBe('cris-AbCdEfGhIj1234567890');
    expect(out.data.originId).not.toBe('');
    expect(out.data.abilities.map((a) => a.name)).toEqual(['NEX 10% - Poder da Casa']);
    expect(out.data.abilities[0].description).toBe('Faz algo & mais');
    expect(out.data.rituals[0].ref).toBe('ritual-decadencia');
    expect(out.data.inventory.items.map((i) => [i.kind, i.category, i.spaces])).toEqual([
      ['protecao', 1, 2],
      ['arma', 0, 1],
    ]);
    expect(out.data.attacks[0]).toMatchObject({ damage: '1d4+3', critical: '19/x2', skill: 'luta' });
    expect(out.data.description.history).toBe('um\ndois');
    expect(out.portrait).toBe('https://example.com/a.png');
    expect(out.warnings.join(' ')).toContain('Culinária');
  });

  it('gera uma ficha que o site aceita guardar', () => {
    expect(characterSchemaFor('op1').safeParse(out.data).success).toBe(true);
  });

  it('não quebra com uma ficha quase vazia', () => {
    const empty = convertCrisDoc(doc({ statsClass: 'Mundano', nex: '0%' }));
    expect(empty.name).toBe('Sem nome');
    expect(empty.data.classId).toBe('sobrevivente');
    expect(characterSchemaFor('op1').safeParse(empty.data).success).toBe(true);
  });

  it('corta o que passa do limite e avisa', () => {
    const big = convertCrisDoc(doc({ name: 'x'.repeat(200), description: { history: 'a'.repeat(9000) } }));
    expect(big.name).toHaveLength(80);
    expect(big.data.description.history).toHaveLength(5000);
    expect(big.warnings.join(' ')).toContain('cortados');
  });

  it('reconhece o prefixo de NEX e não soma modificações de novo', () => {
    const out = convertCrisDoc(
      doc({
        statsClass: 'Combatente',
        nex: '80%',
        attributes: { str: 1 },
        protectionDefense: 14,
        powers: [{ name: 'NEX 10% - Casca Grossa' }],
        inventory: [
          { name: 'Proteção Pesada', itemType: 'protection', defense: 14, category: 'IV', slots: '7', equipped: true, mods: [{ name: 'Reforçada', modType: 'mod' }, { name: 'Blindada', modType: 'mod' }] },
        ],
      }),
    );
    const derived = op1Derive(out.data);
    expect(out.data.trailId).not.toBe('');
    expect(out.data.abilities).toEqual([]);
    expect(out.data.inventory.items[0].category).toBe(2);
    expect(derived.itemsByCategory[3]).toBe(1);
    expect(derived.loadUsed).toBe(7);
    expect(out.warnings.join(' ')).toContain('No C.R.I.S. a Defesa era 25');
  });

  it('soma a capacidade de itens com espaço negativo', () => {
    const out = convertCrisDoc(doc({ attributes: { str: 1 }, maxLoad: 5, inventory: [{ name: 'Mochila Militar', itemType: 'misc', slots: -2 }] }));
    expect(op1Derive(out.data).loadMax).toBe(7);
  });

  it('lê o id do link', () => {
    expect(crisAgentId('https://crisordemparanormal.com/agente/AbCdEfGhIj1234567890?x=1')).toBe('AbCdEfGhIj1234567890');
    expect(crisAgentId('https://crisordemparanormal.com/agentes')).toBeNull();
    expect(isCrisBackup({ formato: 'ucop-backup-cris', fichas: [] })).toBe(true);
    expect(isCrisBackup({ sheets: [] })).toBe(false);
    expect(htmlToText('<ul><li>a</li><li>b</li></ul>')).toBe('• a\n• b');
  });
});
