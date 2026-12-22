import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { SignupMode } from '@ucop/shared';
import { api, errorMessage } from '@client/api';
import { useAuth } from '@client/auth';
import { LicenseSeal } from '../common/LicenseSeal';

export function AuthPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/campanhas';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [signup, setSignup] = useState<SignupMode>('open');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'register') return;
    api<{ signup: SignupMode }>('/api/auth/options')
      .then((res) => setSignup(res.signup))
      .catch(() => {}); // o servidor confere de novo no envio
  }, [mode]);

  function changeMode(next: 'login' | 'register') {
    setMode(next);
    setError(null);
  }

  if (user) return <Navigate to={from} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password, signup === 'code' ? code : undefined);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-screen">
      <div className="card auth-card">
        <h1 className="brand">
          UCOP<span>.simulator</span>
        </h1>
        <p className="muted">Mesa virtual de RPG para jogar com os amigos.</p>

        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => changeMode('login')}
          >
            Entrar
          </button>
          <button
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'active' : ''}
            onClick={() => changeMode('register')}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={onSubmit} className="stack">
          {mode === 'register' && (
            <label>
              Nome
              <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" />
            </label>
          )}
          <label>
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label>
            Senha
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 6 : 1}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>
          {mode === 'register' && signup === 'code' && (
            <label>
              Código de cadastro
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                maxLength={100}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
              />
              <small className="muted">Peça a quem cuida do site. Não é o convite da mesa.</small>
            </label>
          )}
          {mode === 'register' && signup === 'closed' && (
            <p className="muted">O cadastro está fechado. Se você já tem conta, use a aba Entrar.</p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="primary" disabled={busy || (mode === 'register' && signup === 'closed')}>
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>
      </div>
      <LicenseSeal large />
    </div>
  );
}
