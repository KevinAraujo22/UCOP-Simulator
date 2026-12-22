/**
 * Entrada da Vercel (site online). `npm run build:vercel` junta tudo em dist/vercel.mjs, que
 * api/index.mjs exporta como função.
 */
import { server } from './app';

/** Regras de endereço da Vercel podem prefixar o caminho; o Socket.IO espera /socket.io no começo. */
const fixPath = (req: { url?: string }) => {
  const at = req.url?.indexOf('/socket.io/') ?? -1;
  if (at > 0) req.url = req.url!.slice(at);
};
server.prependListener('request', fixPath);
server.prependListener('upgrade', fixPath);

export default server;
