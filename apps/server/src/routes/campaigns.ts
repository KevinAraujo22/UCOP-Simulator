import { Router } from 'express';
import { createCampaignSchema, joinCampaignSchema, updateCampaignSchema } from '@ucop/shared';
import { currentUser, requireAuth, requireMember } from '../auth';
import { ah, HttpError, parse } from '../http';
import { emitCampaignUpdated, emitMemberJoined } from '../realtime';
import { campaigns, members, toCampaign } from '../repo';

export const campaignsRouter = Router();
campaignsRouter.use('/campaigns', requireAuth);

campaignsRouter.get('/campaigns', ah(async (req, res) => {
  res.json(await campaigns.listForUser(currentUser(req).id));
}));

campaignsRouter.post('/campaigns', ah(async (req, res) => {
  const user = currentUser(req);
  const input = parse(createCampaignSchema, req.body);
  const row = await campaigns.create(input, user.id);
  res.status(201).json({ ...toCampaign(row, 'gm'), role: 'gm', memberCount: 1 });
}));

campaignsRouter.post('/campaigns/join', ah(async (req, res) => {
  const user = currentUser(req);
  const { inviteCode } = parse(joinCampaignSchema, req.body);
  const row = await campaigns.findRowByInvite(inviteCode);
  if (!row) throw new HttpError(404, 'Nenhuma campanha com este código');
  const joined = await members.add(row.id, user.id, 'player');
  const member = (await members.get(row.id, user.id))!;
  if (joined) await emitMemberJoined(member);
  res.json({ ...toCampaign(row, member.role), role: member.role, memberCount: (await members.list(row.id)).length });
}));

campaignsRouter.get('/campaigns/:id', ah(async (req, res) => {
  const user = currentUser(req);
  const member = await requireMember(req.params.id, user.id);
  const row = await campaigns.findRow(req.params.id);
  if (!row) throw new HttpError(404, 'Campanha não encontrada');
  res.json({ ...toCampaign(row, member.role), role: member.role, memberCount: (await members.list(row.id)).length });
}));

/** Mestre: nome, sistema das fichas e regra de determinação. */
campaignsRouter.patch('/campaigns/:id', ah(async (req, res) => {
  await requireMember(req.params.id, currentUser(req).id, { gm: true });
  const patch = parse(updateCampaignSchema, req.body);
  const row = await campaigns.update(req.params.id, patch);
  await emitCampaignUpdated(row.id);
  res.json({ ...toCampaign(row, 'gm'), role: 'gm', memberCount: (await members.list(row.id)).length });
}));

campaignsRouter.get('/campaigns/:id/members', ah(async (req, res) => {
  await requireMember(req.params.id, currentUser(req).id);
  res.json(await members.list(req.params.id));
}));
