import { io, type Socket } from 'socket.io-client';
import type { AckResponse, ClientToServerEvents, ServerToClientEvents } from '@ucop/shared';
import { getApiBase } from './api';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createSocket(token: string, campaignId: string): GameSocket {
  const base = getApiBase();
  const opts = {
    // A mesa vai na conexão: ao reconectar, o servidor já sabe onde encaixar o que ficou pendente.
    auth: { token, campaignId },
    transports: ['websocket', 'polling'],
    // O site (Vercel) renova a conexão a cada poucos minutos: volta logo.
    reconnectionDelay: 300,
  };
  return base ? io(base, opts) : io(opts);
}

/** Converte a resposta {ok, data | error} do ack em Promise. */
export function unwrap<T>(res: AckResponse<T>): T {
  if (!res.ok) throw new Error(res.error);
  return res.data;
}
