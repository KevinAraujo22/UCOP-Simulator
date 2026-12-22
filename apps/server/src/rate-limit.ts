import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';
import type { Request, Response } from 'express';
import { JWT_SECRET } from './config';
import { db } from './db';
import { HttpError } from './http';

/**
 * Limite de tentativas (login e cadastro). A contagem fica no banco porque, na Vercel, cada
 * pedido pode cair em um servidor diferente. IP e e-mail entram embaralhados, nunca em texto.
 */
export interface Limit {
  /** Ex.: "login-ip". */
  name: string;
  /** O que está sendo limitado: IP, e-mail… */
  who: string;
  max: number;
  minutes: number;
}

const keyOf = ({ name, who }: Limit) => createHmac('sha256', JWT_SECRET).update(`${name}\n${who}`).digest('hex');

/** IP de quem pediu. Em IPv6 uma casa recebe um bloco /64 inteiro, então ele conta como um só. */
export function clientIp(req: Request): string {
  const ip = (req.ip ?? '').replace(/^::ffff:(?=\d+\.)/, '');
  if (!isIPv6(ip)) return ip;
  const [head, tail] = ip.split('%')[0].split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? [] : Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0');
  return [...left, ...zeros, ...right].slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(':');
}

/**
 * Conta uma tentativa em cada limite e responde 429 se algum estourou. Chame antes de conferir a
 * senha: assim, muitos pedidos ao mesmo tempo também são contados.
 */
export async function countAttempt(res: Response, limits: Limit[]): Promise<void> {
  const now = new Date();
  const at = now.toISOString();
  if (Math.random() < 0.05) await db.run('DELETE FROM attempts WHERE reset_at <= ?', [at]);
  for (const limit of limits) {
    const row = (await db.get<{ tries: number; reset_at: string }>(
      `INSERT INTO attempts (key, tries, reset_at) VALUES (?, 1, ?)
       ON CONFLICT (key) DO UPDATE SET
         tries = CASE WHEN attempts.reset_at <= ? THEN 1 ELSE attempts.tries + 1 END,
         reset_at = CASE WHEN attempts.reset_at <= ? THEN excluded.reset_at ELSE attempts.reset_at END
       RETURNING tries, reset_at`,
      [keyOf(limit), new Date(now.getTime() + limit.minutes * 60_000).toISOString(), at, at],
    ))!;
    if (row.tries > limit.max) {
      const seconds = Math.max(1, Math.ceil((Date.parse(row.reset_at) - now.getTime()) / 1000));
      const minutes = Math.ceil(seconds / 60);
      res.setHeader('Retry-After', String(seconds));
      throw new HttpError(429, `Muitas tentativas. Tente de novo em ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`);
    }
  }
}

/** Deu certo: devolve a tentativa, para quem acerta a senha nunca ser bloqueado pelo uso normal. */
export async function refundAttempt(limits: Limit[]): Promise<void> {
  for (const limit of limits) await db.run('UPDATE attempts SET tries = tries - 1 WHERE key = ? AND tries > 0', [keyOf(limit)]);
}
