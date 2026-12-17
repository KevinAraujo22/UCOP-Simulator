import { z } from 'zod';
import {
  buildPing,
  castRitualSchema,
  pingSchema,
  createSheetSchema,
  findRitual,
  firstZodMessage,
  newSheetData,
  op1Derive,
  op1SheetSchema,
  op2SheetSchema,
  RITUAL_BASE_COST,
  rollExpression,
  rollOp2,
  rollRequestSchema,
  updateSheetSchema,
  type AckResponse,
  type Campaign,
  type CastRitualInput,
  type Member,
  type Op1SheetData,
  type RollRecord,
  type RollRequest,
  type Sheet,
  op1UsesDetermination,
} from '@ucop/shared';
import type { GameSocket } from '../socket';

/**
 * Mesa local (Ordem 1; no site também Ordem 2): faz no aparelho o papel do servidor — guarda as fichas,
 * rola os dados e conjura rituais com as mesmas regras do pacote compartilhado.
 * Tudo fica no armazenamento local do celular.
 */

export const OFFLINE_USER_ID = 'local';
export const OFFLINE_CAMPAIGN_ID = 'offline';
const STORE_KEY = 'ucop.offline.v1';
const MAX_ROLLS = 100;
const MAX_SHEET_BYTES = 1024 * 1024;

/** Offline o retrato fica dentro da ficha (data URL), já que não há servidor de imagens. */
const localPortrait = z
  .string()
  .max(400_000)
  .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, 'Retrato inválido')
  .nullable()
  .default(null);
const offlineOp1Schema = op1SheetSchema.extend({ portrait: localPortrait });
const offlineOp2Schema = op2SheetSchema.extend({ portrait: localPortrait });
type LocalSystem = 'op1' | 'op2';
const schemaFor = (system: LocalSystem) => (system === 'op2' ? offlineOp2Schema : offlineOp1Schema);

export interface OfflineSettings {
  /** Regra opcional de Determinação (PD no lugar de PE e Sanidade). */
  determination: boolean;
  playerName: string;
}

interface OfflineState {
  settings: OfflineSettings;
  sheets: Sheet[];
  rolls: RollRecord[];
}

export interface OfflineSnapshot extends OfflineState {
  campaign: Campaign;
  members: Member[];
}

const DEFAULT_STATE: OfflineState = {
  settings: { determination: false, playerName: 'Você' },
  sheets: [],
  rolls: [],
};

/** Dado justo com o RNG criptográfico do aparelho (sem viés de módulo). */
export function secureDie(sides: number): number {
  const limit = Math.floor(0x100000000 / sides) * sides;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return (buf[0] % sides) + 1;
}

function uid(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lê e valida um estado salvo (ou um backup importado). Fichas inválidas são descartadas. */
function parseState(raw: unknown): OfflineState {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<OfflineState>;
  const settings = { ...DEFAULT_STATE.settings, ...(obj.settings ?? {}) };
  settings.determination = !!settings.determination;
  settings.playerName = String(settings.playerName || 'Você').slice(0, 40);
  const sheets: Sheet[] = [];
  for (const s of Array.isArray(obj.sheets) ? obj.sheets : []) {
    if (!s || typeof s !== 'object' || (s.system !== 'op1' && s.system !== 'op2') || typeof s.id !== 'string') continue;
    const data = schemaFor(s.system).safeParse(s.data);
    if (!data.success) continue;
    sheets.push({
      id: s.id,
      campaignId: OFFLINE_CAMPAIGN_ID,
      ownerId: OFFLINE_USER_ID,
      system: s.system,
      name: String(s.name || 'Sem nome').slice(0, 80),
      data: data.data as Sheet['data'],
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
    });
  }
  const rolls = (Array.isArray(obj.rolls) ? obj.rolls : []).filter(
    (r): r is RollRecord => !!r && typeof r === 'object' && typeof r.id === 'string' && !!r.detail,
  );
  return { settings, sheets, rolls: rolls.slice(-MAX_ROLLS) };
}

function load(): OfflineState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? parseState(JSON.parse(raw)) : structuredClone(DEFAULT_STATE);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

class OfflineError extends Error {}

export class OfflineTable {
  private state: OfflineState = load();
  private snapshot: OfflineSnapshot = this.buildSnapshot();
  private listeners = new Set<() => void>();
  /** Última falha ao gravar (ex.: armazenamento cheio). */
  saveError: string | null = null;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snapshot;

  private buildSnapshot(): OfflineSnapshot {
    const { settings } = this.state;
    return {
      ...this.state,
      campaign: {
        id: OFFLINE_CAMPAIGN_ID,
        name: 'Mesa offline',
        ownerId: OFFLINE_USER_ID,
        activeSceneId: null,
        system: 'op1',
        determination: settings.determination,
        playersMoveOwnOnly: true,
        createdAt: new Date(0).toISOString(),
      },
      members: [
        {
          campaignId: OFFLINE_CAMPAIGN_ID,
          userId: OFFLINE_USER_ID,
          name: settings.playerName,
          role: 'player',
          joinedAt: new Date(0).toISOString(),
        },
      ],
    };
  }

  private commit(next: OfflineState) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
      this.saveError = null;
    } catch {
      // Sem espaço: mantém o estado anterior para não perder dados ao fechar o app.
      throw new OfflineError('Sem espaço no aparelho para salvar. Remova retratos grandes ou fichas antigas.');
    }
    this.state = next;
    this.snapshot = this.buildSnapshot();
    for (const fn of this.listeners) fn();
  }

  private findSheet(id: string): Sheet {
    const sheet = this.state.sheets.find((s) => s.id === id);
    if (!sheet) throw new OfflineError('Ficha não encontrada');
    return sheet;
  }

  private putSheet(sheet: Sheet) {
    const sheets = this.state.sheets.some((s) => s.id === sheet.id)
      ? this.state.sheets.map((s) => (s.id === sheet.id ? sheet : s))
      : [...this.state.sheets, sheet];
    return sheets;
  }

  private record(label: string, detail: RollRecord['detail']): RollRecord {
    return {
      id: uid(),
      campaignId: OFFLINE_CAMPAIGN_ID,
      userId: OFFLINE_USER_ID,
      userName: this.state.settings.playerName,
      label,
      secret: false,
      createdAt: new Date().toISOString(),
      detail,
    };
  }

  // ------------------------------------------------------------------ ações
  createSheet(input: unknown, system: LocalSystem = 'op1'): Sheet {
    const parsed = createSheetSchema.safeParse(input);
    if (!parsed.success) throw new OfflineError(firstZodMessage(parsed.error));
    const sheet: Sheet = {
      id: uid(),
      campaignId: OFFLINE_CAMPAIGN_ID,
      ownerId: OFFLINE_USER_ID,
      system,
      name: parsed.data.name,
      data: newSheetData(system),
      updatedAt: new Date().toISOString(),
    };
    this.commit({ ...this.state, sheets: [...this.state.sheets, sheet] });
    return sheet;
  }

  updateSheet(input: unknown): Sheet {
    const parsed = updateSheetSchema.safeParse(input);
    if (!parsed.success) throw new OfflineError(firstZodMessage(parsed.error));
    const sheet = this.findSheet(parsed.data.id);
    const merged = { ...(sheet.data as Record<string, unknown>), ...parsed.data.patch };
    const result = schemaFor(sheet.system as LocalSystem).safeParse(merged);
    if (!result.success) throw new OfflineError(firstZodMessage(result.error));
    if (JSON.stringify(result.data).length > MAX_SHEET_BYTES) throw new OfflineError('Ficha grande demais');
    const updated: Sheet = {
      ...sheet,
      name: parsed.data.name ?? sheet.name,
      data: result.data as Sheet['data'],
      updatedAt: new Date().toISOString(),
    };
    this.commit({ ...this.state, sheets: this.putSheet(updated) });
    return updated;
  }

  deleteSheet(id: string): null {
    this.findSheet(id);
    this.commit({ ...this.state, sheets: this.state.sheets.filter((s) => s.id !== id) });
    return null;
  }

  /** Rolagens por expressão ("3d20kh1+5", "2O+3"…) e testes de Ordem 2. */
  roll(input: RollRequest): RollRecord {
    const parsed = rollRequestSchema.safeParse(input);
    if (!parsed.success) throw new OfflineError(firstZodMessage(parsed.error));
    const req = parsed.data;
    let detail: RollRecord['detail'];
    try {
      detail = req.type === 'expr' ? rollExpression(req.expression, secureDie) : rollOp2(req.dice, req.fear ?? null, secureDie);
    } catch (err) {
      throw new OfflineError(err instanceof Error ? err.message : 'Rolagem inválida');
    }
    const rec = this.record(parsed.data.label ?? '', detail);
    this.commit({ ...this.state, rolls: [...this.state.rolls, rec].slice(-MAX_ROLLS) });
    return rec;
  }

  /** Lembrete de habilidade/ritual (no offline, a pessoa é a própria mestra). */
  ping(input: unknown): RollRecord {
    const parsed = pingSchema.safeParse(input);
    if (!parsed.success) throw new OfflineError(firstZodMessage(parsed.error));
    const sheet = this.findSheet(parsed.data.sheetId);
    const ping = buildPing(sheet, parsed.data);
    if (!ping) throw new OfflineError('Item não encontrado na ficha');
    const rec = this.record(`${sheet.name} · ${ping.label}`, ping.detail);
    this.commit({ ...this.state, rolls: [...this.state.rolls, rec].slice(-MAX_ROLLS) });
    return rec;
  }

  /** Conjuração: mesma regra do servidor (custo pelo círculo + forma, desconta PE ou PD). */
  castRitual(input: CastRitualInput): RollRecord {
    const parsed = castRitualSchema.safeParse(input);
    if (!parsed.success) throw new OfflineError(firstZodMessage(parsed.error));
    const req = parsed.data;
    const sheet = this.findSheet(req.sheetId);
    if (sheet.system !== 'op1') throw new OfflineError('Conjuração disponível só em fichas de Ordem 1');
    const data = sheet.data as Op1SheetData;
    const ritual = data.rituals.find((r) => r.id === req.ritualId);
    if (!ritual) throw new OfflineError('Ritual não encontrado na ficha');
    const cat = findRitual(ritual.ref);
    const extra = req.form === 'discente' ? cat?.discente : req.form === 'verdadeiro' ? cat?.verdadeiro : 0;
    if (req.form !== 'normal' && !extra) throw new OfflineError('Este ritual não tem essa forma');
    const cost = Math.max(0, RITUAL_BASE_COST[ritual.circle] + (extra ?? 0) + req.adjust);
    const key = op1UsesDetermination(data, this.state.settings.determination) ? 'pd' : 'pe';
    const current = data[key].current;
    if (current < cost) throw new OfflineError(`${key.toUpperCase()} insuficientes: ${current} disponíveis, custo ${cost}`);
    let effect: ReturnType<typeof rollExpression> | null = null;
    if (req.roll?.trim()) {
      try {
        effect = rollExpression(req.roll, secureDie);
      } catch (err) {
        throw new OfflineError(err instanceof Error ? err.message : 'Rolagem inválida');
      }
    }
    const newData: Op1SheetData = { ...data, [key]: { current: current - cost } };
    const updated: Sheet = { ...sheet, data: newData, updatedAt: new Date().toISOString() };
    const rec = this.record(`${sheet.name} · ${ritual.name}`, {
      type: 'cast',
      ritual: ritual.name,
      element: ritual.element,
      circle: ritual.circle,
      form: req.form,
      cost,
      resource: key === 'pd' ? 'PD' : 'PE',
      remaining: current - cost,
      dt: op1Derive(newData).ritualDt,
      roll: effect,
      total: effect?.total ?? 0,
    });
    this.commit({
      ...this.state,
      sheets: this.putSheet(updated),
      rolls: [...this.state.rolls, rec].slice(-MAX_ROLLS),
    });
    return rec;
  }

  setSettings(patch: Partial<OfflineSettings>) {
    const settings = { ...this.state.settings, ...patch };
    settings.playerName = settings.playerName.trim().slice(0, 40) || 'Você';
    this.commit({ ...this.state, settings });
  }

  clearRolls() {
    this.commit({ ...this.state, rolls: [] });
  }

  /** Backup em texto (JSON) com fichas e ajustes. */
  exportBackup(): string {
    const { settings, sheets } = this.state;
    return JSON.stringify({ app: 'ucop-offline', version: 1, settings, sheets });
  }

  /** Importa um backup. Fichas com o mesmo id são substituídas; as demais são somadas. */
  importBackup(text: string): number {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new OfflineError('O texto colado não é um backup válido.');
    }
    const incoming = parseState(raw);
    if (!incoming.sheets.length) throw new OfflineError('Nenhuma ficha de Ordem 1 encontrada no backup.');
    let sheets = this.state.sheets;
    for (const s of incoming.sheets) sheets = sheets.some((x) => x.id === s.id) ? sheets.map((x) => (x.id === s.id ? s : x)) : [...sheets, s];
    this.commit({ ...this.state, sheets });
    return incoming.sheets.length;
  }

  /**
   * Substituto do socket para os componentes da ficha: responde aos mesmos eventos
   * ('sheet:update', 'roll'…) com o formato { ok, data | error } do servidor.
   */
  createSocket(): GameSocket {
    const dispatch = (event: string, args: unknown[]): AckResponse<unknown> => {
      try {
        switch (event) {
          case 'sheet:create':
            return { ok: true, data: this.createSheet(args[0]) };
          case 'sheet:update':
            return { ok: true, data: this.updateSheet(args[0]) };
          case 'sheet:delete':
            return { ok: true, data: this.deleteSheet(String(args[0])) };
          case 'roll':
            return { ok: true, data: this.roll(args[0] as RollRequest) };
          case 'ritual:cast':
            return { ok: true, data: this.castRitual(args[0] as CastRitualInput) };
          case 'ability:ping':
            return { ok: true, data: this.ping(args[0]) };
          default:
            return { ok: false, error: 'Indisponível no modo offline' };
        }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    };
    const fake = {
      connected: true,
      emit(event: string, ...rest: unknown[]) {
        const ack = typeof rest[rest.length - 1] === 'function' ? (rest.pop() as (r: unknown) => void) : null;
        const res = dispatch(event, rest);
        // Assíncrono, como numa rede de verdade (evita setState durante a renderização).
        if (ack) queueMicrotask(() => ack(res));
        return fake;
      },
      emitWithAck(event: string, ...args: unknown[]) {
        return Promise.resolve(dispatch(event, args));
      },
      on: () => fake,
      off: () => fake,
      removeAllListeners: () => fake,
      disconnect: () => fake,
    };
    return fake as unknown as GameSocket;
  }
}

let instance: OfflineTable | null = null;
export function getOfflineTable(): OfflineTable {
  instance ??= new OfflineTable();
  return instance;
}

/** Reduz a imagem para um retrato leve (JPEG ~256px) guardado dentro da ficha. */
export function imageToPortrait(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, size / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const g = canvas.getContext('2d');
      if (!g) return reject(new Error('Não foi possível processar a imagem'));
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Imagem inválida'));
    };
    img.src = url;
  });
}
