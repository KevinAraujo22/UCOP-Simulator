import { Router } from 'express';
import { ah, HttpError } from '../http';
import { clientIp, countAttempt } from '../rate-limit';

/**
 * Cópia dos retratos do C.R.I.S.: o servidor de imagens deles não deixa o navegador de outro
 * site ler o arquivo. Só repassa imagens do armazenamento do C.R.I.S.; nada é guardado aqui.
 */
export const crisRouter = Router();

const HOST = 'firebasestorage.googleapis.com';
const PATH = '/v0/b/cris-ordem-paranormal.appspot.com/o/';
/** A Vercel recusa respostas acima de 4,5 MB. */
const MAX_BYTES = 4 * 1024 * 1024;

export function crisImageUrl(raw: unknown): URL | null {
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    const ok = url.protocol === 'https:' && url.host === HOST && url.pathname.startsWith(PATH) && !url.username && !url.password;
    return ok ? url : null;
  } catch {
    return null;
  }
}

crisRouter.get('/image', ah(async (req, res) => {
  // Aberto também para o salvar-cris.html rodando como arquivo no computador (sem cookies nem login).
  res.setHeader('Access-Control-Allow-Origin', '*');
  const url = crisImageUrl(req.query.url);
  if (!url) throw new HttpError(400, 'Endereço de imagem não aceito');
  await countAttempt(res, [{ name: 'cris-image', who: clientIp(req), max: 300, minutes: 10 }]);
  const source = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
  const type = source.headers.get('content-type') ?? '';
  if (!source.ok || !/^image\/(png|jpeg|webp|gif)$/.test(type)) throw new HttpError(404, 'Imagem não encontrada no C.R.I.S.');
  if (Number(source.headers.get('content-length') ?? 0) > MAX_BYTES) throw new HttpError(413, 'Imagem grande demais');
  const bytes = Buffer.from(await source.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new HttpError(413, 'Imagem grande demais');
  res.setHeader('Content-Type', type);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(bytes);
}));
