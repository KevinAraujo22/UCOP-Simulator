import { randomInt, randomUUID } from 'node:crypto';
import type { Socket } from 'socket.io';
import {
  clampTokenCell,
  createSheetSchema,
  createTokenSchema,
  firstZodMessage,
  mapSignalSchema,
  moveTokenSchema,
  placeTokenSchema,
  buildPing,
  castRitualSchema,
  chatSchema,
  pingSchema,
  findRitual,
  newSheetData,
  op1Derive,
  RITUAL_BASE_COST,
  rollExpression,
  rollOp2,
  rollRequestSchema,
  sheetSchemaFor,
  updateSheetSchema,
  updateTokenSchema,
  type AckResponse,
  type ChatMessage,
  type ClientToServerEvents,
  type InterServerEvents,
  type Role,
  type RollRecord,
  type Scene,
  type ServerToClientEvents,
  type Op1SheetData,
  type Sheet,
  type SocketData,
  type Token,
  op1UsesDetermination,
  creatureSheetSchema,
  findThreat,
  threatSheetData,
  tokenSizeFor,
  type CreatureSheetData,
} from '@ucop/shared';
import { userFromToken } from './auth';
import { ensureListening, stopWhenIdle } from './bus';
import { ON_VERCEL } from './config';
import { assertCampaignUpload, HttpError, parse } from './http';
import {
  canSeeSheet,
  emitActiveScene,
  emitChat,
  emitRoll,
  emitSignal,
  emitSheetRemoved,
  emitSheetUpserted,
  emitTokenChanged,
  emitTokenRemoved,
  gmSceneState,
  isActiveScene,
  playerSceneState,
  rooms,
  type IoServer,
} from './realtime';
import { campaigns, members, messages, rolls, scenes, sheets, tokens, toCampaign } from './repo';

const MAX_SHEET_BYTES = 512 * 1024;

/** Dado justo com RNG criptográfico: o resultado nasce no servidor. */
const secureDie = (sides: number) => randomInt(1, sides + 1);

/**
 * Mantém os tokens ligados à ficha em dia: troca o retrato/nome se o token ainda
 * usava o retrato/nome antigos (personalizações feitas pelo mestre são preservadas).
 */
async function syncLinkedTokens(before: Sheet, after: Sheet): Promise<void> {
  const oldPortrait = (before.data as { portrait?: string | null }).portrait ?? null;
  const newPortrait = (after.data as { portrait?: string | null }).portrait ?? null;
  if (oldPortrait === newPortrait && before.name === after.name) return;
  for (const token of await tokens.listBySheet(after.id)) {
    const patch: Partial<Token> = {};
    if (oldPortrait !== newPortrait && (token.imageUrl === oldPortrait || token.imageUrl === null)) patch.imageUrl = newPortrait;
    if (before.name !== after.name && token.name === before.name) patch.name = after.name;
    if (!Object.keys(patch).length) continue;
    const scene = await scenes.get(token.sceneId);
    const updated = scene && (await tokens.update(token.id, patch));
    if (updated) await emitTokenChanged(scene, updated, token);
  }
}

function assertSheetInCampaign(sheet: Sheet | undefined, campaignId: string): asserts sheet is Sheet {
  if (!sheet || sheet.campaignId !== campaignId) throw new HttpError(404, 'Ficha não encontrada');
}

async function sheetInCampaign(sheetId: unknown, campaignId: string): Promise<Sheet> {
  const sheet = typeof sheetId === 'string' ? await sheets.get(sheetId) : undefined;
  assertSheetInCampaign(sheet, campaignId);
  return sheet;
}

type IoSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

/**
 * Executa um handler e responde pelo ack com {ok, data} ou {ok:false, error}.
 * Erros de autorização/validação viram mensagens para o cliente.
 */
async function answer<T>(ack: unknown, fn: () => Promise<T>): Promise<void> {
  const reply = typeof ack === 'function' ? (ack as (r: AckResponse<T>) => void) : () => {};
  try {
    reply({ ok: true, data: await fn() });
  } catch (err) {
    if (err instanceof HttpError) reply({ ok: false, error: err.message });
    else {
      console.error('[ucop] erro no socket', err);
      reply({ ok: false, error: 'Erro interno do servidor' });
    }
  }
}

function context(socket: IoSocket): { campaignId: string; role: Role; userId: string } {
  const { campaignId, role, user } = socket.data;
  if (!campaignId || !role) throw new HttpError(400, 'Entre em uma campanha primeiro');
  return { campaignId, role, userId: user.id };
}

function requireGm(socket: IoSocket) {
  const ctx = context(socket);
  if (ctx.role !== 'gm') throw new HttpError(403, 'Apenas o mestre pode fazer isso');
  return ctx;
}

/** Cena da campanha atual do socket. */
async function sceneInCampaign(sceneId: unknown, campaignId: string): Promise<Scene> {
  const scene = typeof sceneId === 'string' ? await scenes.get(sceneId) : undefined;
  if (!scene || scene.campaignId !== campaignId) throw new HttpError(404, 'Cena não encontrada');
  return scene;
}

async function tokenInCampaign(tokenId: unknown, campaignId: string): Promise<{ token: Token; scene: Scene }> {
  const token = typeof tokenId === 'string' ? await tokens.get(tokenId) : undefined;
  const scene = token && (await scenes.get(token.sceneId));
  if (!token || !scene || scene.campaignId !== campaignId) throw new HttpError(404, 'Token não encontrado');
  return { token, scene };
}

async function assertOwnerIsMember(campaignId: string, ownerId: string | null | undefined): Promise<void> {
  if (ownerId && !(await members.get(campaignId, ownerId))) throw new HttpError(400, 'Dono do token não é membro da campanha');
}

/** O token pode ter sido excluído por outra pessoa entre a leitura e a escrita. */
async function saveToken(token: Token, scene: Scene, patch: Parameters<typeof tokens.update>[1]): Promise<Token> {
  const updated = await tokens.update(token.id, patch);
  if (!updated) throw new HttpError(404, 'Token não encontrado');
  await emitTokenChanged(scene, updated, token);
  return updated;
}

/** Um socket acompanha uma campanha por vez. */
async function enterCampaign(socket: IoSocket, campaignId: unknown) {
  const member = typeof campaignId === 'string' ? await members.get(campaignId, socket.data.user.id) : undefined;
  const row = member && (await campaigns.findRow(member.campaignId));
  if (!member || !row) throw new HttpError(404, 'Campanha não encontrada');
  if (socket.data.campaignId) {
    void socket.leave(rooms.gm(socket.data.campaignId));
    void socket.leave(rooms.players(socket.data.campaignId));
  }
  socket.data.campaignId = row.id;
  socket.data.role = member.role;
  void socket.join(member.role === 'gm' ? rooms.gm(row.id) : rooms.players(row.id));
  return { member };
}

/**
 * A Vercel encerra cada conexão aos 5 minutos, sem avisar o navegador. Fechar um pouco antes
 * faz a tela reconectar na hora, em vez de levar até 45 s para notar.
 */
const RECYCLE_MS = Number(process.env.UCOP_RECYCLE_MS ?? (ON_VERCEL ? 270_000 : 0));

export function registerSocketHandlers(io: IoServer): void {
  // Autenticação do handshake: io({ auth: { token } })
  io.use((socket, next) => {
    const { token, campaignId } = (socket.handshake.auth ?? {}) as { token?: unknown; campaignId?: unknown };
    (async () => {
      const user = await userFromToken(typeof token === 'string' ? token : undefined);
      if (!user) throw new Error('Não autenticado');
      socket.data.user = user;
      await ensureListening();
      // Já entra na mesa aqui: ao reconectar, o que a tela guardou para enviar chega antes do
      // 'campaign:join'. Se a mesa não existir, é ele quem dá o erro.
      if (campaignId) await enterCampaign(socket, campaignId).catch(() => {});
    })().then(
      () => next(),
      (err: Error) => {
        if (err.message !== 'Não autenticado') console.error('[ucop] conexão recusada', err);
        next(err);
      },
    );
  });

  io.on('connection', (socket) => {
    void socket.join(rooms.user(socket.data.user.id));

    // Um pedido por vez, na ordem em que a pessoa fez (ex.: dois movimentos seguidos do token).
    let queue: Promise<void> = Promise.resolve();
    const handle = <T>(ack: unknown, fn: () => Promise<T>) => {
      queue = queue.then(() => answer(ack, fn));
    };

    const recycle = RECYCLE_MS ? setTimeout(() => void queue.then(() => socket.conn.close()), RECYCLE_MS) : undefined;
    socket.on('disconnect', () => {
      clearTimeout(recycle);
      stopWhenIdle(() => io.of('/').sockets.size === 0);
    });

    socket.on('campaign:join', (campaignId, ack) =>
      handle(ack, async () => {
        const { member } = await enterCampaign(socket, campaignId);
        const isGm = member.role === 'gm';
        const load = async () => {
          const row = (await campaigns.findRow(member.campaignId))!;
          const gmActiveScene = async () => {
            const scene = row.active_scene_id ? await scenes.get(row.active_scene_id) : undefined;
            return scene ? gmSceneState(scene) : null;
          };
          const [memberList, sceneList, activeScene, sheetList, rollList, messageList] = await Promise.all([
            members.list(row.id),
            isGm ? scenes.list(row.id) : [],
            isGm ? gmActiveScene() : playerSceneState(row.id),
            sheets.list(row.id),
            rolls.recent(row.id, isGm),
            messages.recent(row.id),
          ]);
          return {
            campaign: toCampaign(row, member.role),
            role: member.role,
            members: memberList,
            scenes: sceneList,
            activeScene,
            sheets: sheetList.filter((s) => canSeeSheet(s, member.userId, member.role)),
            rolls: rollList,
            messages: messageList,
          };
        };
        // Se algo mudou na mesa durante a leitura, lê de novo: a tela troca tudo por esta resposta
        // e perderia o aviso que chegou antes dela.
        let changed = false;
        // Sinais do mapa são passageiros: não mudam o que está sendo lido.
        const mark = (event: string) => {
          if (event !== 'map:signaled') changed = true;
        };
        socket.onAnyOutgoing(mark);
        try {
          let state = await load();
          for (let i = 0; changed && i < 3; i++) {
            changed = false;
            state = await load();
          }
          return state;
        } finally {
          socket.offAnyOutgoing(mark);
        }
      }),
    );

    // -------------------------------------------------------------- fichas
    socket.on('sheet:create', (input, ack) =>
      handle(ack, async () => {
        const { campaignId, role, userId } = context(socket);
        const data = parse(createSheetSchema, input);
        const campaign = (await campaigns.findRow(campaignId))!;
        if (data.creature && role !== 'gm') throw new HttpError(403, 'Apenas o mestre cria criaturas');
        let ownerId: string | null = userId;
        if (role === 'gm') {
          ownerId = data.creature ? null : (data.ownerId ?? null);
          await assertOwnerIsMember(campaignId, ownerId);
        }
        const system = data.creature ? 'creature' : campaign.system;
        let name = data.name;
        let sheetData = newSheetData(system);
        if (data.threatId) {
          const threat = findThreat(data.threatId);
          if (!threat || !data.creature) throw new HttpError(400, 'Criatura do bestiário não encontrada');
          const all = await sheets.list(campaignId);
          const names = new Set(all.map((s) => s.name));
          name = threat.name;
          for (let n = 2; names.has(name); n++) name = `${threat.name} ${n}`;
          // A imagem que o mestre pôs numa cópia vale para as próximas.
          const portrait = all
            .filter((s) => s.system === 'creature' && (s.data as CreatureSheetData).threatId === threat.id)
            .map((s) => (s.data as CreatureSheetData).portrait)
            .find(Boolean);
          sheetData = creatureSheetSchema.parse({ ...threatSheetData(threat), portrait: portrait ?? null });
        }
        const sheet = await sheets.create({ campaignId, ownerId, system, name, data: sheetData });
        await emitSheetUpserted(sheet);
        return sheet;
      }),
    );

    socket.on('sheet:update', (input, ack) =>
      handle(ack, async () => {
        const { campaignId, role, userId } = context(socket);
        const data = parse(updateSheetSchema, input);
        if (data.ownerId !== undefined && role !== 'gm') throw new HttpError(403, 'Apenas o mestre troca o dono');
        await assertOwnerIsMember(campaignId, data.ownerId);
        const { before, after } = await sheets.change(data.id, (sheet) => {
          assertSheetInCampaign(sheet, campaignId);
          if (!canSeeSheet(sheet, userId, role)) throw new HttpError(404, 'Ficha não encontrada');
          if (data.ownerId && sheet.system === 'creature') throw new HttpError(400, 'Criaturas não têm dono');
          const merged = { ...(sheet.data as Record<string, unknown>), ...data.patch };
          const result = sheetSchemaFor(sheet.system).safeParse(merged);
          if (!result.success) throw new HttpError(400, firstZodMessage(result.error));
          if (JSON.stringify(result.data).length > MAX_SHEET_BYTES) throw new HttpError(400, 'Ficha grande demais');
          assertCampaignUpload(campaignId, (result.data as { portrait: string | null }).portrait);
          return {
            ...sheet,
            name: data.name ?? sheet.name,
            ownerId: data.ownerId !== undefined ? data.ownerId : sheet.ownerId,
            data: result.data,
          };
        });
        await emitSheetUpserted(after, before.ownerId);
        await syncLinkedTokens(before, after);
        return after;
      }),
    );

    socket.on('sheet:delete', (sheetId, ack) =>
      handle(ack, async () => {
        const { campaignId, role, userId } = context(socket);
        const sheet = await sheetInCampaign(sheetId, campaignId);
        if (role !== 'gm' && sheet.ownerId !== userId) throw new HttpError(403, 'Você só pode excluir as suas fichas');
        await sheets.delete(sheet.id);
        await emitSheetRemoved(sheet);
        return null;
      }),
    );

    // ------------------------------------------------------------ rituais
    // Conjurar: o servidor confere a ficha, desconta PE (ou PD, na regra de
    // Determinação) e transmite o resultado — inclusive a rolagem do efeito.
    socket.on('ritual:cast', (input, ack) =>
      handle(ack, async () => {
        const { campaignId, role, userId } = context(socket);
        const req = parse(castRitualSchema, input);
        const campaign = (await campaigns.findRow(campaignId))!;
        let effect: ReturnType<typeof rollExpression> | null = null;
        if (req.roll?.trim()) {
          try {
            effect = rollExpression(req.roll, secureDie);
          } catch (err) {
            throw new HttpError(400, err instanceof Error ? err.message : 'Rolagem inválida');
          }
        }
        let detail: RollRecord['detail'] | undefined;
        const { after } = await sheets.change(req.sheetId, (sheet) => {
          assertSheetInCampaign(sheet, campaignId);
          if (!canSeeSheet(sheet, userId, role)) throw new HttpError(404, 'Ficha não encontrada');
          if (sheet.system !== 'op1') throw new HttpError(400, 'A conjuração de rituais é das fichas de Ordem 1');
          const data = sheet.data as Op1SheetData;
          const ritual = data.rituals.find((r) => r.id === req.ritualId);
          if (!ritual) throw new HttpError(404, 'Ritual não encontrado na ficha');
          const cat = findRitual(ritual.ref);
          const extra = req.form === 'discente' ? cat?.discente : req.form === 'verdadeiro' ? cat?.verdadeiro : 0;
          if (req.form !== 'normal' && !extra) throw new HttpError(400, 'Este ritual não tem essa forma');
          const cost = Math.max(0, RITUAL_BASE_COST[ritual.circle] + (extra ?? 0) + req.adjust);
          const key = op1UsesDetermination(data, !!campaign.determination) ? 'pd' : 'pe';
          const current = data[key].current;
          if (current < cost) {
            throw new HttpError(400, `${key.toUpperCase()} insuficientes: ${current} disponíveis, custo ${cost}`);
          }
          const newData: Op1SheetData = { ...data, [key]: { current: current - cost } };
          detail = {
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
          };
          return { ...sheet, data: newData };
        });
        await emitSheetUpserted(after);
        const cast = detail as Extract<RollRecord['detail'], { type: 'cast' }>;
        const record: RollRecord = {
          id: randomUUID(),
          campaignId,
          userId,
          userName: socket.data.user.name,
          label: `${after.name} · ${cast.ritual}`,
          secret: role === 'gm' && !!req.secret,
          createdAt: new Date().toISOString(),
          detail: cast,
        };
        await rolls.add(record);
        await emitRoll(record);
        return record;
      }),
    );

    // ------------------------------------------------------- lembrete (ping)
    // Mostra à mesa uma habilidade/ritual da ficha. Mestre: qualquer ficha. Jogador: só as próprias.
    socket.on('ability:ping', (input, ack) =>
      handle(ack, async () => {
        const { campaignId, role, userId } = context(socket);
        const req = parse(pingSchema, input);
        const sheet = await sheetInCampaign(req.sheetId, campaignId);
        if (role !== 'gm' && (sheet.system === 'creature' || sheet.ownerId !== userId)) {
          throw new HttpError(403, 'Você só pode avisar a mesa sobre as suas fichas');
        }
        const ping = buildPing(sheet, req);
        if (!ping) throw new HttpError(404, 'Item não encontrado na ficha');
        const record: RollRecord = {
          id: randomUUID(),
          campaignId,
          userId,
          userName: socket.data.user.name,
          label: `${sheet.name} · ${ping.label}`,
          secret: false,
          createdAt: new Date().toISOString(),
          detail: ping.detail,
        };
        await rolls.add(record);
        await emitRoll(record);
        return record;
      }),
    );

    // --------------------------------------------- sinais no mapa (passageiros)
    // Fila própria, para o laser não atrasar rolagens e movimentos.
    let signals: Promise<void> = Promise.resolve();
    // Evita consultar o banco a cada ponto do laser.
    let signalScene: { key: string; active: boolean; until: number } | null = null;
    socket.on('map:signal', (input) => {
      signals = signals
        .then(async () => {
          const { campaignId, role, userId } = context(socket);
          const parsed = mapSignalSchema.safeParse(input);
          if (!parsed.success) return;
          const key = `${campaignId}:${parsed.data.sceneId}`;
          if (signalScene?.key !== key || Date.now() > signalScene.until) {
            const scene = await sceneInCampaign(parsed.data.sceneId, campaignId);
            signalScene = { key, active: await isActiveScene(scene), until: Date.now() + 3000 };
          }
          if (role !== 'gm' && !signalScene.active) return;
          await emitSignal(campaignId, signalScene.active, socket.id, { ...parsed.data, userId, userName: socket.data.user.name });
        })
        .catch((err) => {
          if (!(err instanceof HttpError)) console.error('[ucop] sinal do mapa', err);
        });
    });

    // --------------------------------------------------------------- chat
    socket.on('chat:send', (input, ack) =>
      handle(ack, async () => {
        const { campaignId } = context(socket);
        const { text } = parse(chatSchema, input);
        const message: ChatMessage = {
          id: randomUUID(),
          campaignId,
          userId: socket.data.user.id,
          userName: socket.data.user.name,
          text,
          createdAt: new Date().toISOString(),
        };
        await messages.add(message);
        await emitChat(message);
        return message;
      }),
    );

    // ------------------------------------------------------------- rolagens
    socket.on('roll', (input, ack) =>
      handle(ack, async () => {
        const { campaignId, role } = context(socket);
        const req = parse(rollRequestSchema, input);
        let detail: RollRecord['detail'];
        try {
          detail =
            req.type === 'expr'
              ? rollExpression(req.expression, secureDie)
              : rollOp2(req.dice, req.fear ?? null, secureDie);
        } catch (err) {
          throw new HttpError(400, err instanceof Error ? err.message : 'Rolagem inválida');
        }
        const roll: RollRecord = {
          id: randomUUID(),
          campaignId,
          userId: socket.data.user.id,
          userName: socket.data.user.name,
          label: req.label ?? '',
          secret: role === 'gm' && !!req.secret,
          createdAt: new Date().toISOString(),
          detail,
        };
        await rolls.add(roll);
        await emitRoll(roll);
        return roll;
      }),
    );

    socket.on('scene:view', (sceneId, ack) =>
      handle(ack, async () => {
        const { campaignId } = requireGm(socket);
        return gmSceneState(await sceneInCampaign(sceneId, campaignId));
      }),
    );

    socket.on('scene:activate', (sceneId, ack) =>
      handle(ack, async () => {
        const { campaignId } = requireGm(socket);
        const id = sceneId === null ? null : (await sceneInCampaign(sceneId, campaignId)).id;
        await campaigns.setActiveScene(campaignId, id);
        await emitActiveScene(campaignId);
        return null;
      }),
    );

    socket.on('token:create', (input, ack) =>
      handle(ack, async () => {
        const { campaignId } = requireGm(socket);
        const data = parse(createTokenSchema, input);
        const scene = await sceneInCampaign(data.sceneId, campaignId);
        await assertOwnerIsMember(campaignId, data.ownerId);
        assertCampaignUpload(campaignId, data.imageUrl);
        if (data.sheetId) await sheetInCampaign(data.sheetId, campaignId);
        const pos = clampTokenCell(data.x, data.y, data.size, scene);
        const token = await tokens.create({ ...data, ...pos });
        await emitTokenChanged(scene, token);
        return token;
      }),
    );

    socket.on('token:update', (input, ack) =>
      handle(ack, async () => {
        const { campaignId } = requireGm(socket);
        const { id, patch } = parse(updateTokenSchema, input);
        const { token, scene } = await tokenInCampaign(id, campaignId);
        await assertOwnerIsMember(campaignId, patch.ownerId);
        assertCampaignUpload(campaignId, patch.imageUrl);
        if (patch.sheetId) await sheetInCampaign(patch.sheetId, campaignId);
        // Posição só entra se mudou (ou se o tamanho novo empurra o token para dentro do mapa).
        const { x, y, size } = { ...token, ...patch };
        const pos = clampTokenCell(x, y, size, scene);
        return saveToken(token, scene, { ...patch, ...(pos.x !== token.x || pos.y !== token.y ? pos : {}) });
      }),
    );

    // Servidor autoritativo: o jogador só move tokens visíveis, na cena ativa, e — com o
    // toggle ligado (padrão) — apenas os próprios.
    socket.on('token:move', (input, ack) =>
      handle(ack, async () => {
        const { campaignId, role, userId } = context(socket);
        const { id, x, y } = parse(moveTokenSchema, input);
        const { token, scene } = await tokenInCampaign(id, campaignId);
        if (role !== 'gm') {
          const campaign = (await campaigns.findRow(campaignId))!;
          if (token.hidden || scene.id !== campaign.active_scene_id) throw new HttpError(404, 'Token não encontrado');
          if (token.ownerId !== userId && campaign.players_move_own_only !== 0) {
            throw new HttpError(403, 'Você só pode mover os seus tokens');
          }
        }
        return saveToken(token, scene, clampTokenCell(x, y, token.size, scene));
      }),
    );

    // Arrastar ficha → mapa. Mestre: qualquer ficha, em qualquer cena. Jogador: só as
    // próprias, na cena ativa. Se a ficha já tem token na cena, ele é movido.
    socket.on('token:place', (input, ack) =>
      handle(ack, async () => {
        const { campaignId, role, userId } = context(socket);
        const data = parse(placeTokenSchema, input);
        const sheet = await sheetInCampaign(data.sheetId, campaignId);
        const scene = await sceneInCampaign(data.sceneId, campaignId);
        if (role !== 'gm') {
          if (sheet.system === 'creature' || sheet.ownerId !== userId) {
            throw new HttpError(403, 'Você só pode colocar os seus personagens no mapa');
          }
          if ((await campaigns.findRow(campaignId))?.active_scene_id !== scene.id) throw new HttpError(403, 'Esta cena não está ativa');
        }
        const existing = (await tokens.listByScene(scene.id)).find((t) => t.sheetId === sheet.id);
        if (existing) {
          if (role !== 'gm' && existing.hidden) throw new HttpError(404, 'Token não encontrado');
          return saveToken(existing, scene, clampTokenCell(data.x, data.y, existing.size, scene));
        }
        const creature = sheet.system === 'creature';
        const portrait = (sheet.data as { portrait?: string | null }).portrait ?? null;
        const size = creature ? tokenSizeFor((sheet.data as CreatureSheetData).size) : 1;
        const token = await tokens.create({
          sceneId: scene.id,
          name: sheet.name,
          ...clampTokenCell(data.x, data.y, size, scene),
          size,
          color: creature ? '#b91c1c' : '#7c3aed',
          imageUrl: portrait,
          ownerId: creature ? null : sheet.ownerId,
          // Criaturas entram ocultas: o mestre revela quando quiser.
          hidden: creature,
          sheetId: sheet.id,
        });
        await emitTokenChanged(scene, token);
        return token;
      }),
    );

    socket.on('token:delete', (tokenId, ack) =>
      handle(ack, async () => {
        const { campaignId } = requireGm(socket);
        const { token, scene } = await tokenInCampaign(tokenId, campaignId);
        await tokens.delete(token.id);
        await emitTokenRemoved(scene, token);
        return null;
      }),
    );
  });
}
