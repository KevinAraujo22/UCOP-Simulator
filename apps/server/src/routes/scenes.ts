import { Router } from 'express';
import { clampTokenCell, createSceneSchema, updateSceneSchema, type Scene } from '@ucop/shared';
import { currentUser, requireAuth, requireMember } from '../auth';
import { ah, assertCampaignUpload, HttpError, parse } from '../http';
import {
  emitActiveScene,
  emitSceneDeleted,
  emitSceneList,
  emitSceneUpdated,
  emitTokenChanged,
  gmSceneState,
  isActiveScene,
  playerSceneState,
} from '../realtime';
import { campaigns, scenes, tokens } from '../repo';

export const scenesRouter = Router();
scenesRouter.use(['/campaigns', '/scenes'], requireAuth);

async function loadScene(id: string): Promise<Scene> {
  const scene = await scenes.get(id);
  if (!scene) throw new HttpError(404, 'Cena não encontrada');
  return scene;
}

/** Mestre: todas as cenas. Jogador: apenas a cena ativa (se houver). */
scenesRouter.get('/campaigns/:id/scenes', ah(async (req, res) => {
  const member = await requireMember(req.params.id, currentUser(req).id);
  if (member.role === 'gm') {
    res.json(await scenes.list(req.params.id));
    return;
  }
  const state = await playerSceneState(req.params.id);
  res.json(state ? [state.scene] : []);
}));

scenesRouter.post('/campaigns/:id/scenes', ah(async (req, res) => {
  await requireMember(req.params.id, currentUser(req).id, { gm: true });
  const input = parse(createSceneSchema, req.body);
  assertCampaignUpload(req.params.id, input.backgroundUrl);
  const scene = await scenes.create(req.params.id, input);
  await emitSceneList(req.params.id);
  res.status(201).json(scene);
}));

/** Estado completo (cena + tokens). Jogadores só acessam a cena ativa, sem ocultos. */
scenesRouter.get('/scenes/:id', ah(async (req, res) => {
  const scene = await loadScene(req.params.id);
  const member = await requireMember(scene.campaignId, currentUser(req).id);
  if (member.role === 'gm') {
    res.json(await gmSceneState(scene));
    return;
  }
  const state = await playerSceneState(scene.campaignId);
  if (!state || state.scene.id !== scene.id) throw new HttpError(404, 'Cena não encontrada');
  res.json(state);
}));

scenesRouter.patch('/scenes/:id', ah(async (req, res) => {
  const scene = await loadScene(req.params.id);
  await requireMember(scene.campaignId, currentUser(req).id, { gm: true });
  const patch = parse(updateSceneSchema, req.body);
  assertCampaignUpload(scene.campaignId, patch.backgroundUrl);
  const updated = await scenes.update({ ...scene, ...patch });
  await emitSceneUpdated(updated);

  // Se o mapa encolheu, traz de volta os tokens que ficaram para fora.
  if (updated.width < scene.width || updated.height < scene.height) {
    for (const token of await tokens.listByScene(updated.id)) {
      const pos = clampTokenCell(token.x, token.y, token.size, updated);
      if (pos.x !== token.x || pos.y !== token.y) {
        const moved = await tokens.update(token.id, pos);
        if (moved) await emitTokenChanged(updated, moved, token);
      }
    }
  }
  res.json(updated);
}));

scenesRouter.delete('/scenes/:id', ah(async (req, res) => {
  const scene = await loadScene(req.params.id);
  await requireMember(scene.campaignId, currentUser(req).id, { gm: true });
  const wasActive = await isActiveScene(scene);
  await scenes.delete(scene.id);
  if (wasActive) {
    await campaigns.setActiveScene(scene.campaignId, null);
    await emitActiveScene(scene.campaignId);
  }
  await emitSceneDeleted(scene);
  res.status(204).end();
}));
