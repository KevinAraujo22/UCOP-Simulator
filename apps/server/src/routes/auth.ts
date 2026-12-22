import { createHash, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { loginSchema, registerSchema, type AuthResponse, type SignupMode } from '@ucop/shared';
import { clearAuthCookie, currentUser, requireAuth, setAuthCookie, signToken } from '../auth';
import { SIGNUP_CODE, SIGNUP_MODE } from '../config';
import { ah, HttpError, parse } from '../http';
import { clientIp, countAttempt, refundAttempt, type Limit } from '../rate-limit';
import { users } from '../repo';

export const authRouter = Router();

/** Maiúsculas não importam: teclado de celular costuma trocar a primeira letra. */
const digest = (code: string) => createHash('sha256').update(code.trim().toLowerCase()).digest();
const validCode = (code: string) => timingSafeEqual(digest(code), digest(SIGNUP_CODE));

/** Comparado quando o e-mail não existe, para a resposta demorar o mesmo e não revelar quem tem conta. */
const NO_ACCOUNT_HASH = bcrypt.hashSync('sem conta', 10);

/** A tela de cadastro pergunta se precisa mostrar o campo do código. */
authRouter.get('/options', (_req, res) => {
  res.json({ signup: SIGNUP_MODE } satisfies { signup: SignupMode });
});

authRouter.post(
  '/register',
  ah(async (req, res) => {
    if (SIGNUP_MODE === 'closed') throw new HttpError(403, 'O cadastro está fechado neste site');
    const input = parse(registerSchema, req.body);
    await countAttempt(res, [{ name: 'register-ip', who: clientIp(req), max: 20, minutes: 60 }]);
    if (SIGNUP_MODE === 'code' && !validCode(input.code ?? '')) {
      throw new HttpError(403, 'Código de cadastro incorreto. Peça o código a quem cuida do site.');
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await users.create({ name: input.name, email: input.email, passwordHash });
    if (!user) throw new HttpError(409, 'Já existe uma conta com este e-mail');
    const token = signToken(user);
    setAuthCookie(res, token);
    res.status(201).json({ token, user } satisfies AuthResponse);
  }),
);

authRouter.post(
  '/login',
  ah(async (req, res) => {
    const input = parse(loginSchema, req.body);
    const ip = clientIp(req);
    const limits: Limit[] = [
      // Um grupo inteiro pode estar na mesma rede: o limite por IP é folgado.
      { name: 'login-ip', who: ip, max: 50, minutes: 15 },
      { name: 'login-ip-email', who: `${ip} ${input.email}`, max: 10, minutes: 15 },
      // Muitos IPs tentando a mesma conta.
      { name: 'login-email', who: input.email, max: 100, minutes: 60 },
    ];
    await countAttempt(res, limits);
    const found = await users.findAuthByEmail(input.email);
    const ok = await bcrypt.compare(input.password, found?.passwordHash ?? NO_ACCOUNT_HASH);
    if (!found || !ok) throw new HttpError(401, 'E-mail ou senha incorretos');
    await refundAttempt(limits);
    const token = signToken(found.user);
    setAuthCookie(res, token);
    res.json({ token, user: found.user } satisfies AuthResponse);
  }),
);

/** Retorna o usuário atual e renova o cookie usado para carregar imagens. */
authRouter.get('/me', requireAuth, (req, res) => {
  const user = currentUser(req);
  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({ token, user } satisfies AuthResponse);
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});
