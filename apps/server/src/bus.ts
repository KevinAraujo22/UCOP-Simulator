import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { DATABASE_URL } from './config';
import { db } from './db';

/**
 * Ponte entre servidores. Na Vercel, duas pessoas da mesma mesa podem cair em servidores
 * diferentes; cada aviso ("dado rolado", "token movido"…) passa pelo LISTEN/NOTIFY do Postgres
 * e chega às conexões de todos. No PC há um servidor só e nada disto é ligado.
 */
export interface BusMessage {
  to: string[];
  except: string[];
  event: string;
  args: unknown[];
}
type Envelope = { from: string } & ({ message: BusMessage } | { ref: string });

const CHANNEL = 'ucop';
/** O NOTIFY aceita até 8000 bytes; acima disso o conteúdo vai por uma tabela. */
const MAX_NOTIFY_BYTES = 7500;
const CHECK_MS = 20_000;
const IDLE_MS = 10_000;

const enabled = db.kind === 'postgres';
const me = randomUUID();

let listener: pg.Client | null = null;
let connecting: Promise<void> | null = null;
let check: NodeJS.Timeout | null = null;
let idle: NodeJS.Timeout | null = null;
let inOrder: Promise<void> = Promise.resolve();
let deliver: (message: BusMessage) => void = () => {};
let onGap: () => void = () => {};

/** `gap`: a escuta caiu e avisos podem ter se perdido (as telas precisam recarregar o estado). */
export function setBusHandlers(handlers: { deliver(message: BusMessage): void; gap(): void }): void {
  deliver = handlers.deliver;
  onGap = handlers.gap;
}

/** Manda aos outros servidores. Aguarde: depois da resposta, a Vercel pode pausar este. */
export async function publish(message: BusMessage): Promise<void> {
  if (!enabled) return;
  try {
    let payload = JSON.stringify({ from: me, message } satisfies Envelope);
    if (Buffer.byteLength(payload) > MAX_NOTIFY_BYTES) {
      const ref = randomUUID();
      await db.run("DELETE FROM bus_messages WHERE created_at < now() - interval '5 minutes'");
      await db.run('INSERT INTO bus_messages (id, payload) VALUES (?, ?)', [ref, JSON.stringify(message)]);
      payload = JSON.stringify({ from: me, ref } satisfies Envelope);
    }
    await db.run('SELECT pg_notify(?, ?)', [CHANNEL, payload]);
  } catch (err) {
    // A mudança já está gravada; quem não recebeu o aviso a vê ao reconectar.
    console.error('[ucop] falha ao avisar os outros servidores', err);
  }
}

async function receive(raw: string): Promise<void> {
  const envelope = JSON.parse(raw) as Envelope;
  if (envelope.from === me) return;
  if ('message' in envelope) return deliver(envelope.message);
  const row = await db.get<{ payload: string }>('SELECT payload FROM bus_messages WHERE id = ?', [envelope.ref]);
  if (row) deliver(JSON.parse(row.payload) as BusMessage);
}

function lost(client: pg.Client): void {
  if (listener !== client) return;
  listener = null;
  client.end().catch(() => {});
  onGap();
}

async function connect(): Promise<void> {
  // Tempo máximo por consulta: uma conexão morta durante uma pausa não responde nem dá erro.
  const client = new pg.Client({ connectionString: DATABASE_URL, connectionTimeoutMillis: 15_000, query_timeout: 5000, keepAlive: true });
  client.on('error', () => lost(client));
  client.on('end', () => lost(client));
  client.on('notification', (n) => {
    inOrder = inOrder.then(() => receive(n.payload ?? '')).catch((err) => console.error('[ucop] aviso ignorado', err));
  });
  await client.connect();
  await client.query(`LISTEN ${CHANNEL}`);
  listener = client;
}

/** Garante que este servidor está ouvindo. Chamado antes de aceitar cada conexão. */
export async function ensureListening(): Promise<void> {
  if (!enabled) return;
  if (idle) clearTimeout(idle);
  idle = null;
  const current = listener;
  if (current) {
    try {
      await current.query('SELECT 1');
      return;
    } catch {
      lost(current);
    }
  }
  connecting ??= connect().finally(() => {
    connecting = null;
  });
  await connecting;
  check ??= setInterval(() => {
    const client = listener;
    client?.query('SELECT 1').catch(() => lost(client));
  }, CHECK_MS);
}

/** Sem ninguém conectado, para de ouvir: assim o Neon pode dormir e não gasta a cota. */
export function stopWhenIdle(stillIdle: () => boolean): void {
  if (!enabled || idle) return;
  idle = setTimeout(() => {
    idle = null;
    if (!stillIdle()) return;
    if (check) clearInterval(check);
    check = null;
    const client = listener;
    listener = null;
    client?.end().catch(() => {});
  }, IDLE_MS);
}
