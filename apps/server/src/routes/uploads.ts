import { Router } from 'express';
import multer from 'multer';
import { MAX_UPLOAD_BYTES } from '../config';
import { currentUser, requireAuth, requireMember } from '../auth';
import { ah, HttpError } from '../http';
import { isImageType, readImage, saveImage } from '../storage';

const ID_RE = /^[\w-]+$/;
const FILE_RE = /^[\w-]+\.(png|jpg|webp|gif)$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    if (isImageType(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, 'Formato não suportado (use PNG, JPG, WEBP ou GIF)'));
  },
});

/** POST /api/campaigns/:id/uploads — membro envia uma imagem (campo "file"): mapas, tokens, retratos. */
export const uploadsApiRouter = Router();
uploadsApiRouter.post(
  '/campaigns/:id/uploads',
  requireAuth,
  (req, _res, next) => {
    if (!ID_RE.test(req.params.id)) return next(new HttpError(400, 'Campanha inválida'));
    requireMember(req.params.id, currentUser(req).id).then(() => next(), next);
  },
  upload.single('file'),
  ah(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Nenhum arquivo enviado (campo "file")');
    const name = await saveImage(req.params.id, req.file.mimetype, req.file.buffer);
    res.status(201).json({ url: `/uploads/${req.params.id}/${name}` });
  }),
);

/** GET /uploads/:campaignId/:file — apenas membros da campanha. */
export const uploadsServeRouter = Router();
uploadsServeRouter.get('/:campaignId/:file', requireAuth, ah(async (req, res) => {
  const { campaignId, file } = req.params;
  if (!ID_RE.test(campaignId) || !FILE_RE.test(file)) throw new HttpError(404, 'Arquivo não encontrado');
  await requireMember(campaignId, currentUser(req).id);
  const image = await readImage(campaignId, file);
  if (!image) throw new HttpError(404, 'Arquivo não encontrado');
  // O nome é único e o conteúdo nunca muda: o navegador pode guardar por bastante tempo.
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.type(image.type).send(image.bytes);
}));
