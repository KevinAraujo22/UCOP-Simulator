import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Character, Sheet } from '@ucop/shared';

/** Servidor de mentira, com as mesmas regras de versão do verdadeiro. */
const server = vi.hoisted(() => ({
  rows: new Map<string, Character>(),
  calls: [] as string[],
  down: false,
  /** Grava, mas a resposta se perde no caminho. */
  loseNext: false,
  user: 'u1',
}));

vi.mock('../src/api', () => {
  class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
      public body?: unknown,
    ) {
      super(message);
    }
  }
  const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  return {
    ApiError,
    getStoredToken: () => `x.${btoa(JSON.stringify({ sub: server.user }))}.y`,
    async api(path: string, opts: { method?: string; body?: Record<string, never> } = {}) {
      await Promise.resolve();
      if (server.down) throw new TypeError('Failed to fetch');
      const method = opts.method ?? (opts.body ? 'POST' : 'GET');
      const id = path.split('/')[3];
      const body = opts.body && copy(opts.body as Record<string, unknown>);
      server.calls.push(method);
      const answer = <T>(v: T): T => {
        if (server.loseNext) {
          server.loseNext = false;
          throw new TypeError('Failed to fetch');
        }
        return copy(v);
      };
      if (method === 'GET') return answer([...server.rows.values()]);
      if (method === 'DELETE') return void server.rows.delete(id);
      if (method === 'POST') {
        const row = body as unknown as Character;
        if (!server.rows.has(row.id)) server.rows.set(row.id, { ...row, rev: 1, updatedAt: 't1' });
        return answer(server.rows.get(row.id));
      }
      const current = server.rows.get(id);
      if (!current) throw new ApiError(404, 'não encontrado');
      const { rev, patch, name } = body as { rev: number; patch: object; name?: string };
      if (rev !== current.rev) throw new ApiError(409, 'conflito', { current: copy(current) });
      const next = { ...current, name: name ?? current.name, data: { ...current.data, ...patch }, rev: rev + 1 } as Character;
      server.rows.set(id, next);
      return answer(next);
    },
  };
});

const { AccountTable } = await import('../src/account/table');
type Table = InstanceType<typeof AccountTable>;

const settle = () => new Promise((r) => setTimeout(r, 20));
const open = async (): Promise<Table> => {
  const table = new AccountTable('u1', 'Agente');
  await table.refresh(true);
  return table;
};
const sheetOf = (t: Table, id: string) => t.getSnapshot().sheets.find((s) => s.id === id) as Sheet;
const field = (v: { data: unknown }, key: string) => (v.data as Record<string, unknown>)[key];

beforeEach(() => {
  server.rows.clear();
  server.calls.length = 0;
  server.down = false;
  server.loseNext = false;
  server.user = 'u1';
});

describe('personagens da conta', () => {
  it('cria, edita e exclui no servidor, e outro aparelho enxerga', async () => {
    const a = await open();
    const { id } = a.createSheet({ name: 'Ana' });
    await settle();
    expect(server.rows.get(id)?.name).toBe('Ana');
    a.updateSheet({ id, name: 'Ana B', patch: { origin: 'Policial' } });
    await settle();
    const b = await open();
    expect(sheetOf(b, id).name).toBe('Ana B');
    expect(field(sheetOf(b, id), 'origin')).toBe('Policial');
    b.deleteSheet(id);
    await settle();
    expect(server.rows.size).toBe(0);
    await a.refresh(true);
    expect(a.getSnapshot().sheets).toHaveLength(0);
  });

  it('não envia nada quando nada mudou', async () => {
    const a = await open();
    const { id } = a.createSheet({ name: 'Ana' });
    await settle();
    server.calls.length = 0;
    a.updateSheet({ id, patch: {} });
    await settle();
    expect(server.calls).toEqual([]);
    expect(a.getStatus()).toBe('saved');
  });

  it('guarda a mudança durante uma queda e envia depois', async () => {
    const a = await open();
    const { id } = a.createSheet({ name: 'Ana' });
    await settle();
    server.down = true;
    a.updateSheet({ id, patch: { origin: 'Atleta' } });
    await settle();
    expect(a.getStatus()).toBe('offline');
    expect(a.hasPending()).toBe(true);
    server.down = false;
    await a.sync();
    expect(field(server.rows.get(id)!, 'origin')).toBe('Atleta');
    expect(a.getStatus()).toBe('saved');
    expect(a.hasPending()).toBe(false);
  });

  it('resposta perdida na criação não duplica nem perde edições seguintes', async () => {
    const a = await open();
    server.loseNext = true;
    const { id } = a.createSheet({ name: 'Ana' });
    await settle();
    expect(a.getStatus()).toBe('offline');
    a.updateSheet({ id, patch: { origin: 'Artista' } });
    await settle();
    expect(server.rows.size).toBe(1);
    expect(field(server.rows.get(id)!, 'origin')).toBe('Artista');
    expect(field(sheetOf(a, id), 'origin')).toBe('Artista');
  });

  it('dois aparelhos em partes diferentes: as duas mudanças ficam', async () => {
    const a = await open();
    const { id } = a.createSheet({ name: 'Ana' });
    await settle();
    const b = await open();
    const warn = vi.fn();
    b.onMessage = warn;
    a.updateSheet({ id, patch: { origin: 'Chef' } });
    await settle();
    b.updateSheet({ id, patch: { trail: 'Médico de campo' } });
    await settle();
    expect(field(server.rows.get(id)!, 'origin')).toBe('Chef');
    expect(field(server.rows.get(id)!, 'trail')).toBe('Médico de campo');
    expect(field(sheetOf(b, id), 'origin')).toBe('Chef');
    expect(warn).not.toHaveBeenCalled();
  });

  it('dois aparelhos na mesma parte: avisa e não sobrescreve', async () => {
    const a = await open();
    const { id } = a.createSheet({ name: 'Ana' });
    await settle();
    const b = await open();
    const warn = vi.fn();
    b.onMessage = warn;
    a.updateSheet({ id, patch: { origin: 'Chef' } });
    await settle();
    b.updateSheet({ id, patch: { origin: 'Atleta' } });
    await settle();
    expect(field(server.rows.get(id)!, 'origin')).toBe('Chef');
    expect(field(sheetOf(b, id), 'origin')).toBe('Chef');
    expect(warn).toHaveBeenCalledOnce();
  });

  it('envia fichas do navegador uma vez só', async () => {
    const a = await open();
    const { id } = a.createSheet({ name: 'Ana' });
    await settle();
    const local = { ...sheetOf(a, id) };
    a.addSheets([local, { ...local, id: 'outra-ficha', name: 'Bia' }]);
    await settle();
    expect([...server.rows.values()].map((r) => r.name).sort()).toEqual(['Ana', 'Bia']);
  });

  it('não grava na conta de quem entrou depois no mesmo navegador', async () => {
    const a = await open();
    server.user = 'u2';
    a.createSheet({ name: 'Ana' });
    await settle();
    expect(server.rows.size).toBe(0);
    expect(a.getStatus()).toBe('expired');
  });
});
