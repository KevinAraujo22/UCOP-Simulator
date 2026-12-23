import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { CORS_ORIGINS, ON_VERCEL, PACKAGED, WEB_DIST } from './config';
import { currentUser, requireAuth } from './auth';
import { getPublicUrl, tunnelEnabled } from './launcher';
import { errorHandler } from './http';
import { setIo, type IoServer } from './realtime';
import { authRouter } from './routes/auth';
import { campaignsRouter } from './routes/campaigns';
import { charactersRouter } from './routes/characters';
import { crisRouter } from './routes/cris';
import { scenesRouter } from './routes/scenes';
import { uploadsApiRouter, uploadsServeRouter } from './routes/uploads';
import { registerSocketHandlers } from './socket';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', ON_VERCEL ? 1 : 'loopback'); // Vercel, ou Cloudflare Tunnel / proxy reverso local
app.use(express.json({ limit: '1mb' }));

// CORS só para as origens do app de celular (ver CORS_ORIGINS). Sem credenciais:
// o app autentica pelo cabeçalho Authorization.
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && CORS_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
/** Link público do túnel (quando o exe abriu um) — mostrado ao mestre na mesa. */
app.get('/api/server-info', requireAuth, (req, res) => {
  currentUser(req);
  res.json({ publicUrl: getPublicUrl(), packaged: PACKAGED, tunnel: !ON_VERCEL && tunnelEnabled() });
});
app.use('/api/auth', authRouter);
app.use('/api/characters', charactersRouter);
app.use('/api/cris', crisRouter);
app.use('/api', uploadsApiRouter);
app.use('/api', campaignsRouter);
app.use('/api', scenesRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});
app.use('/uploads', uploadsServeRouter);

// No PC, o próprio servidor entrega o front-end compilado (apps/exe/dist). No site, a Vercel entrega apps/web/dist.
export const hasWebBuild = fs.existsSync(path.join(WEB_DIST, 'index.html'));
if (hasWebBuild) {
  app.use(express.static(WEB_DIST, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(WEB_DIST, 'index.html'));
  });
}

app.use(errorHandler);

/** API, tempo real e imagens, sem abrir porta: `index.ts` abre no PC e `vercel.ts` entrega à Vercel. */
export const server = http.createServer(app);
const io: IoServer = new Server(server, { serveClient: false, cors: { origin: CORS_ORIGINS } });
setIo(io);
registerSocketHandlers(io);
