import { Router } from 'express';
import {
  CHARACTER_LIMITS,
  characterSchemaFor,
  createCharacterSchema,
  updateCharacterSchema,
  type Character,
  type GameSystem,
  type SheetData,
} from '@ucop/shared';
import { currentUser, requireAuth } from '../auth';
import { ah, HttpError, parse } from '../http';
import { characters } from '../repo';

/** Personagens da conta: cada pessoa só enxerga e altera os próprios. */
export const charactersRouter = Router();
charactersRouter.use(requireAuth);

function checkData(system: GameSystem, raw: unknown): SheetData {
  const data = parse(characterSchemaFor(system), raw);
  if (Buffer.byteLength(JSON.stringify(data)) > CHARACTER_LIMITS.bytes) throw new HttpError(413, 'Ficha grande demais');
  return data;
}

charactersRouter.get('/', ah(async (req, res) => {
  res.json(await characters.list(currentUser(req).id));
}));

charactersRouter.post('/', ah(async (req, res) => {
  const user = currentUser(req);
  const input = parse(createCharacterSchema, req.body);
  // Reenvio (ex.: a resposta anterior se perdeu na rede): devolve o que já está salvo.
  const existing = await characters.get(user.id, input.id);
  if (existing) {
    res.json(existing);
    return;
  }
  if ((await characters.count(user.id)) >= CHARACTER_LIMITS.perUser) {
    throw new HttpError(400, `Limite de ${CHARACTER_LIMITS.perUser} personagens por conta atingido`);
  }
  const data = checkData(input.system, input.data);
  const created = await characters.create(user.id, { id: input.id, system: input.system, name: input.name, data });
  // Dois envios iguais ao mesmo tempo: o segundo devolve o que o primeiro gravou.
  res.status(created ? 201 : 200).json(created ?? (await characters.get(user.id, input.id)));
}));

charactersRouter.patch('/:id', ah(async (req, res) => {
  const user = currentUser(req);
  const input = parse(updateCharacterSchema, req.body);
  // Quem editou decide o que fazer com a versão mais nova.
  const conflict = (current: Character) => res.status(409).json({ error: 'Esta ficha foi alterada em outro aparelho', current });
  const current = await characters.get(user.id, req.params.id);
  if (!current) throw new HttpError(404, 'Personagem não encontrado');
  if (current.rev !== input.rev) {
    conflict(current);
    return;
  }
  const data = checkData(current.system, { ...(current.data as unknown as Record<string, unknown>), ...input.patch });
  const saved = await characters.update(user.id, { ...current, name: input.name ?? current.name, data });
  if (saved) {
    res.json(saved);
    return;
  }
  // Outro aparelho gravou entre a leitura e a escrita.
  const newer = await characters.get(user.id, req.params.id);
  if (!newer) throw new HttpError(404, 'Personagem não encontrado');
  conflict(newer);
}));

charactersRouter.delete('/:id', ah(async (req, res) => {
  await characters.delete(currentUser(req).id, req.params.id);
  res.status(204).end();
}));
