import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { MAX_CAMPAIGN_IMAGES_BYTES, MAX_TOTAL_IMAGES_BYTES, UPLOADS_DIR } from './config';
import { db } from './db';
import { HttpError } from './http';

/** Imagens das mesas: em disco no PC; no banco no site, porque a Vercel não guarda arquivos. */
const TYPES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const TYPE_BY_EXT = Object.fromEntries(Object.entries(TYPES).map(([type, ext]) => [ext, type]));

export const isImageType = (type: string) => type in TYPES;

/** Grava a imagem e devolve o nome do arquivo. */
export async function saveImage(campaignId: string, type: string, bytes: Buffer): Promise<string> {
  const name = `${randomUUID()}${TYPES[type]}`;
  if (db.kind === 'sqlite') {
    const dir = path.join(UPLOADS_DIR, campaignId);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, name), bytes);
    return name;
  }
  const used = (await db.get<{ total: number; mine: number }>(
    `SELECT CAST(COALESCE(SUM(size), 0) AS INTEGER) AS total,
            CAST(COALESCE(SUM(CASE WHEN campaign_id = ? THEN size ELSE 0 END), 0) AS INTEGER) AS mine FROM files`,
    [campaignId],
  ))!;
  if (used.mine + bytes.length > MAX_CAMPAIGN_IMAGES_BYTES) throw new HttpError(400, 'Esta mesa atingiu o limite de imagens');
  if (used.total + bytes.length > MAX_TOTAL_IMAGES_BYTES) throw new HttpError(400, 'O site está sem espaço para novas imagens');
  await db.run('INSERT INTO files (campaign_id, name, type, size, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    campaignId,
    name,
    type,
    bytes.length,
    bytes,
    new Date().toISOString(),
  ]);
  return name;
}

export async function readImage(campaignId: string, name: string): Promise<{ type: string; bytes: Buffer } | undefined> {
  if (db.kind === 'postgres') return db.get('SELECT type, bytes FROM files WHERE campaign_id = ? AND name = ?', [campaignId, name]);
  try {
    return { type: TYPE_BY_EXT[path.extname(name)], bytes: await fs.readFile(path.join(UPLOADS_DIR, campaignId, name)) };
  } catch {
    return undefined;
  }
}
