import type { Character, Sheet, SheetData } from '@ucop/shared';
import { api, ApiError, getStoredToken } from '../api';
import { OFFLINE_CAMPAIGN_ID, OFFLINE_USER_ID, OfflineTable, type OfflineState } from '../offline/engine';

/**
 * Personagens da conta: as mesmas regras da mesa local, mas guardados no servidor.
 *
 * A tela muda na hora e o envio vem depois. `base` é a última versão confirmada pelo
 * servidor; o que há para enviar é sempre a diferença entre a tela e `base`. Assim, uma
 * falha de rede não perde nada: basta comparar e tentar de novo.
 */
export type SyncStatus = 'loading' | 'failed' | 'saved' | 'saving' | 'offline' | 'expired';

const RETRY_MS = 5000;
const REFRESH_MIN_MS = 10_000;

type Dict = Record<string, unknown>;
type Op =
  | { type: 'create'; sheet: Sheet }
  | { type: 'update'; sheet: Sheet; base: Character; keys: string[]; renamed: boolean }
  | { type: 'delete'; id: string };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const dict = (data: SheetData) => data as unknown as Dict;
const changedKeys = (a: Dict, b: Dict) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k], b[k]));

const toSheet = (c: Character): Sheet => ({
  id: c.id,
  campaignId: OFFLINE_CAMPAIGN_ID,
  ownerId: OFFLINE_USER_ID,
  system: c.system,
  name: c.name,
  data: c.data,
  updatedAt: c.updatedAt,
});

/** Dono do token guardado: outra pessoa pode ter entrado neste navegador. */
function tokenUserId(): string | null {
  try {
    const part = getStoredToken()!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(part)) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

export class AccountTable extends OfflineTable {
  private base = new Map<string, Character>();
  private loaded = false;
  private busy = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastRefresh = 0;
  private status: SyncStatus = 'loading';
  /** Avisos para a pessoa (conflito, limite atingido…). */
  onMessage: (msg: string) => void = () => {};

  constructor(
    readonly accountId: string,
    playerName: string,
  ) {
    super({ settings: { determination: false, playerName }, sheets: [], rolls: [] });
  }

  getStatus = (): SyncStatus => this.status;

  hasPending(): boolean {
    return this.loaded && this.nextOp() !== null;
  }

  /** Copia fichas deste navegador para a conta. As que já estão nela são ignoradas. */
  addSheets(sheets: Sheet[]): void {
    const known = new Set(this.state.sheets.map((s) => s.id));
    this.commit({ ...this.state, sheets: [...this.state.sheets, ...sheets.filter((s) => !known.has(s.id))] });
  }

  /** Busca a lista no servidor. `force` ignora o intervalo mínimo entre buscas. */
  async refresh(force = false): Promise<void> {
    if (this.busy || (!force && Date.now() - this.lastRefresh < REFRESH_MIN_MS)) return;
    if (tokenUserId() !== this.accountId) return this.setStatus('expired');
    this.busy = true;
    if (!this.loaded) this.setStatus('loading');
    try {
      const list = await api<Character[]>('/api/characters');
      this.lastRefresh = Date.now();
      this.adopt(list);
      this.loaded = true;
    } catch (err) {
      this.fail(err);
      return;
    } finally {
      this.busy = false;
    }
    await this.sync();
  }

  /** Envia tudo o que falta, uma operação por vez. */
  async sync(): Promise<void> {
    // Se já houver um envio em andamento, ele mesmo pega as mudanças novas.
    if (!this.loaded || this.busy) return;
    this.busy = true;
    this.clearTimer();
    try {
      for (let op = this.nextOp(); op; op = this.nextOp()) {
        if (tokenUserId() !== this.accountId) return this.setStatus('expired');
        this.setStatus('saving');
        await this.run(op);
      }
      this.setStatus('saved');
    } catch (err) {
      this.fail(err);
    } finally {
      this.busy = false;
    }
  }

  dispose(): void {
    this.clearTimer();
    this.loaded = false;
  }

  protected persist(_next: OfflineState): void {
    // O estado novo só vale depois deste método: envia em seguida.
    queueMicrotask(() => void this.sync());
  }

  private nextOp(): Op | null {
    for (const sheet of this.state.sheets) {
      const base = this.base.get(sheet.id);
      if (!base) return { type: 'create', sheet };
      const keys = changedKeys(dict(sheet.data), dict(base.data));
      const renamed = sheet.name !== base.name;
      if (keys.length || renamed) return { type: 'update', sheet, base, keys, renamed };
    }
    const alive = new Set(this.state.sheets.map((s) => s.id));
    for (const id of this.base.keys()) if (!alive.has(id)) return { type: 'delete', id };
    return null;
  }

  private async run(op: Op): Promise<void> {
    try {
      if (op.type === 'delete') {
        await api(`/api/characters/${op.id}`, { method: 'DELETE' });
        this.base.delete(op.id);
        return;
      }
      const { sheet } = op;
      if (op.type === 'create') {
        const body = { id: sheet.id, system: sheet.system, name: sheet.name, data: sheet.data };
        // Num reenvio, o servidor devolve o que já tinha: a diferença vai no próximo passo.
        this.base.set(sheet.id, await api<Character>('/api/characters', { body }));
        return;
      }
      const patch = Object.fromEntries(op.keys.map((k) => [k, dict(sheet.data)[k]]));
      const body = { rev: op.base.rev, patch, ...(op.renamed ? { name: sheet.name } : {}) };
      this.confirm(sheet, await api<Character>(`/api/characters/${sheet.id}`, { method: 'PATCH', body }));
    } catch (err) {
      if (!(err instanceof ApiError) || err.status === 401 || err.status === 429 || err.status >= 500 || op.type === 'delete') throw err;
      this.reject(op, err);
    }
  }

  /** O servidor gravou `sent`. Mantém o que a pessoa mudou enquanto a resposta vinha. */
  private confirm(sent: Sheet, saved: Character): void {
    this.base.set(saved.id, saved);
    const now = this.state.sheets.find((s) => s.id === saved.id);
    if (!now) return;
    const editing = changedKeys(dict(now.data), dict(sent.data));
    this.replace(this.merge(saved, now, editing, now.name !== sent.name));
  }

  /** O servidor recusou: resolve de um jeito que não fique tentando para sempre. */
  private reject(op: Exclude<Op, { type: 'delete' }>, err: ApiError): void {
    const { sheet } = op;
    if (op.type === 'create') {
      this.drop(sheet.id);
      this.onMessage(`"${sheet.name}" não foi salva na conta: ${err.message}`);
      return;
    }
    if (err.status === 404) {
      this.base.delete(sheet.id);
      this.drop(sheet.id);
      this.onMessage(`"${sheet.name}" foi excluída em outro aparelho.`);
      return;
    }
    const current = err.status === 409 ? (err.body as { current?: Character }).current : undefined;
    if (!current) {
      this.replace(toSheet(op.base));
      this.onMessage(`Mudança não salva em "${sheet.name}": ${err.message}`);
      return;
    }
    // Conflito: partes diferentes da ficha se juntam; na mesma parte vale a do servidor.
    const now = this.state.sheets.find((s) => s.id === sheet.id) ?? sheet;
    const mine = changedKeys(dict(now.data), dict(op.base.data));
    const theirs = new Set(changedKeys(dict(current.data), dict(op.base.data)));
    const renamed = now.name !== op.base.name;
    const nameClash = renamed && current.name !== op.base.name && current.name !== now.name;
    const clash = nameClash || mine.some((k) => theirs.has(k) && !same(dict(now.data)[k], dict(current.data)[k]));
    this.base.set(current.id, current);
    if (this.state.sheets.some((s) => s.id === sheet.id)) {
      this.replace(this.merge(current, now, mine.filter((k) => !theirs.has(k)), renamed && !nameClash));
    }
    if (clash) this.onMessage(`"${current.name}" também foi alterada em outro aparelho. Ficou a versão de lá: confira a sua última mudança.`);
  }

  /** Versão do servidor com as partes `keys` (e o nome) da tela por cima. */
  private merge(server: Character, local: Sheet, keys: string[], keepName: boolean): Sheet {
    const mine = Object.fromEntries(keys.map((k) => [k, dict(local.data)[k]]));
    return { ...toSheet(server), name: keepName ? local.name : server.name, data: { ...dict(server.data), ...mine } as unknown as SheetData };
  }

  /** Junta a lista do servidor ao que está na tela, sem tocar no que ainda não foi enviado. */
  private adopt(list: Character[]): void {
    const server = new Map(list.map((c) => [c.id, c]));
    const shown = new Set(this.state.sheets.map((s) => s.id));
    const sheets: Sheet[] = [];
    for (const sheet of this.state.sheets) {
      const base = this.base.get(sheet.id);
      const fresh = server.get(sheet.id);
      const dirty = !base || sheet.name !== base.name || changedKeys(dict(sheet.data), dict(base.data)).length > 0;
      if (dirty) sheets.push(sheet);
      else if (fresh) {
        this.base.set(fresh.id, fresh);
        sheets.push(fresh.rev === base.rev ? sheet : toSheet(fresh));
      } else this.base.delete(sheet.id);
    }
    for (const c of list) {
      // Está em `base` mas não na tela: exclusão ainda não enviada.
      if (shown.has(c.id) || this.base.has(c.id)) continue;
      this.base.set(c.id, c);
      sheets.push(toSheet(c));
    }
    this.apply({ ...this.state, sheets });
  }

  private replace(sheet: Sheet): void {
    this.apply({ ...this.state, sheets: this.state.sheets.map((s) => (s.id === sheet.id ? sheet : s)) });
  }

  private drop(id: string): void {
    this.apply({ ...this.state, sheets: this.state.sheets.filter((s) => s.id !== id) });
  }

  private fail(err: unknown): void {
    if (err instanceof ApiError && err.status === 401) return this.setStatus('expired');
    if (!this.loaded) return this.setStatus('failed');
    this.setStatus('offline');
    this.clearTimer();
    this.timer = setTimeout(() => void this.sync(), RETRY_MS);
  }

  private clearTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private setStatus(status: SyncStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.emitChange();
  }
}

let instance: AccountTable | null = null;

/** Uma mesa por conta. Sair e entrar de novo com a mesma conta mantém o que faltava enviar. */
export function getAccountTable(user: { id: string; name: string }): AccountTable {
  if (instance?.accountId !== user.id) {
    instance?.dispose();
    instance = new AccountTable(user.id, user.name);
  }
  return instance;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void instance?.sync());
  window.addEventListener('focus', () => void instance?.refresh());
  window.addEventListener('beforeunload', (e) => {
    if (instance?.hasPending()) e.preventDefault();
  });
}
