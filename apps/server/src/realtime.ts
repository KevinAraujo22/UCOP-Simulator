import type { Server } from 'socket.io';
import type {
  ChatMessage,
  ClientToServerEvents,
  InterServerEvents,
  MapSignal,
  Member,
  Role,
  RollRecord,
  Scene,
  SceneState,
  ServerToClientEvents,
  Sheet,
  SocketData,
  Token,
} from '@ucop/shared';
import { publish, setBusHandlers, type BusMessage } from './bus';
import { campaigns, scenes, tokens, toCampaign } from './repo';

export type IoServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

let io: IoServer | null = null;

export function setIo(server: IoServer): void {
  io = server;
  setBusHandlers({
    deliver: emitLocal,
    // Avisos podem ter se perdido: derruba as conexões, e cada tela volta com o estado atual.
    gap: () => {
      for (const socket of server.of('/').sockets.values()) socket.conn.close();
    },
  });
}

/** Entrega às conexões deste servidor. */
function emitLocal({ to, except, event, args }: BusMessage): void {
  // O tipo do evento é conferido em `send`; aqui ele pode ter vindo de outro servidor.
  (io?.to(to).except(except) as { emit(event: string, ...args: unknown[]): unknown } | undefined)?.emit(event, ...args);
}

/** Envia às salas, neste servidor e nos outros. */
function send<E extends keyof ServerToClientEvents>(to: string[], event: E, ...args: Parameters<ServerToClientEvents[E]>): Promise<void> {
  return sendExcept(to, [], event, ...args);
}
function sendExcept<E extends keyof ServerToClientEvents>(
  to: string[],
  except: string[],
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): Promise<void> {
  const message: BusMessage = { to, except, event, args };
  emitLocal(message);
  return publish(message);
}

/** Salas por campanha: mestres recebem tudo; jogadores só o que podem ver. */
export const rooms = {
  gm: (campaignId: string) => `campaign:${campaignId}:gm`,
  players: (campaignId: string) => `campaign:${campaignId}:players`,
  /** Todas as conexões de um usuário (para fichas privadas). */
  user: (userId: string) => `user:${userId}`,
};

/** Quem pode ver uma ficha: o mestre sempre; o jogador só a própria (criaturas, nunca). */
export function canSeeSheet(sheet: Sheet, userId: string, role: Role): boolean {
  return role === 'gm' || (sheet.system !== 'creature' && sheet.ownerId === userId);
}

export async function emitSheetUpserted(sheet: Sheet, previousOwnerId?: string | null): Promise<void> {
  const to = [rooms.gm(sheet.campaignId)];
  if (sheet.ownerId && sheet.system !== 'creature') to.push(rooms.user(sheet.ownerId));
  await send(to, 'sheet:upserted', sheet);
  // Se a ficha trocou de dono, o dono anterior deixa de vê-la.
  if (previousOwnerId && previousOwnerId !== sheet.ownerId) {
    await sendExcept([rooms.user(previousOwnerId)], [rooms.gm(sheet.campaignId)], 'sheet:removed', sheet.id);
  }
}

export async function emitSheetRemoved(sheet: Sheet): Promise<void> {
  const to = [rooms.gm(sheet.campaignId)];
  if (sheet.ownerId) to.push(rooms.user(sheet.ownerId));
  await send(to, 'sheet:removed', sheet.id);
}

export async function emitRoll(roll: RollRecord): Promise<void> {
  const to = [rooms.gm(roll.campaignId)];
  if (!roll.secret) to.push(rooms.players(roll.campaignId));
  await send(to, 'roll:new', roll);
}

export async function emitChat(message: ChatMessage): Promise<void> {
  await send([rooms.gm(message.campaignId), rooms.players(message.campaignId)], 'chat:new', message);
}

/** Sinal no mapa: não volta a quem mandou; só chega aos jogadores se a cena for a ativa. */
export async function emitSignal(campaignId: string, toPlayers: boolean, senderId: string, signal: MapSignal): Promise<void> {
  const to = [rooms.gm(campaignId)];
  if (toPlayers) to.push(rooms.players(campaignId));
  await sendExcept(to, [senderId], 'map:signaled', signal);
}

export async function emitCampaignUpdated(campaignId: string): Promise<void> {
  const row = await campaigns.findRow(campaignId);
  if (!row) return;
  await send([rooms.gm(campaignId)], 'campaign:updated', toCampaign(row, 'gm'));
  await send([rooms.players(campaignId)], 'campaign:updated', toCampaign(row, 'player'));
}

export async function isActiveScene(scene: Scene): Promise<boolean> {
  return (await campaigns.findRow(scene.campaignId))?.active_scene_id === scene.id;
}

/** Estado de uma cena como o mestre vê (todos os tokens). */
export async function gmSceneState(scene: Scene): Promise<SceneState> {
  return { scene, tokens: await tokens.listByScene(scene.id) };
}

/** Estado da cena ativa como os jogadores veem (sem tokens ocultos). */
export async function playerSceneState(campaignId: string): Promise<SceneState | null> {
  const activeId = (await campaigns.findRow(campaignId))?.active_scene_id;
  const scene = activeId ? await scenes.get(activeId) : undefined;
  if (!scene) return null;
  return { scene, tokens: (await tokens.listByScene(scene.id)).filter((t) => !t.hidden) };
}

export async function emitSceneList(campaignId: string): Promise<void> {
  await send([rooms.gm(campaignId)], 'scene:list', await scenes.list(campaignId));
}

export async function emitSceneUpdated(scene: Scene): Promise<void> {
  const to = [rooms.gm(scene.campaignId)];
  if (await isActiveScene(scene)) to.push(rooms.players(scene.campaignId));
  await send(to, 'scene:updated', scene);
}

export async function emitSceneDeleted(scene: Scene): Promise<void> {
  await send([rooms.gm(scene.campaignId)], 'scene:deleted', scene.id);
}

/** Avisa todos sobre a cena ativa e envia aos jogadores o estado filtrado. */
export async function emitActiveScene(campaignId: string): Promise<void> {
  const state = await playerSceneState(campaignId);
  await send([rooms.gm(campaignId), rooms.players(campaignId)], 'scene:active', state?.scene.id ?? null);
  await send([rooms.players(campaignId)], 'scene:state', state);
}

/**
 * Propaga a criação/alteração de um token. Para jogadores, um token que ficou
 * oculto vira "removido" e um token oculto nunca é enviado.
 */
export async function emitTokenChanged(scene: Scene, token: Token, previous?: Token): Promise<void> {
  const gm = rooms.gm(scene.campaignId);
  const players = rooms.players(scene.campaignId);
  const active = await isActiveScene(scene);
  await send(active && !token.hidden ? [gm, players] : [gm], 'token:upserted', token);
  if (active && token.hidden && previous && !previous.hidden) {
    await send([players], 'token:removed', { sceneId: scene.id, tokenId: token.id });
  }
}

export async function emitTokenRemoved(scene: Scene, token: Token): Promise<void> {
  const to = [rooms.gm(scene.campaignId)];
  if (!token.hidden && (await isActiveScene(scene))) to.push(rooms.players(scene.campaignId));
  await send(to, 'token:removed', { sceneId: scene.id, tokenId: token.id });
}

export async function emitMemberJoined(member: Member): Promise<void> {
  await send([rooms.gm(member.campaignId), rooms.players(member.campaignId)], 'member:joined', member);
}
