import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SYSTEM_LABELS, type CampaignSummary, type GameSystem } from '@ucop/shared';
import { api, errorMessage } from '@client/api';
import { useAuth } from '@client/auth';
import { CopyButton } from '@ui/common/CopyButton';

type Server = 'checking' | 'online' | 'offline';
type Panel = 'criar' | 'entrar' | null;

/** Aba Jogar: criar uma mesa (mestre) ou entrar numa com o código (jogador). */
export function PlayPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [server, setServer] = useState<Server>('checking');
  const [panel, setPanel] = useState<Panel>(null);
  const [list, setList] = useState<CampaignSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [system, setSystem] = useState<GameSystem>('op1');
  const [determination, setDetermination] = useState(false);
  const [code, setCode] = useState('');

  useEffect(() => {
    api<{ ok?: boolean }>('/api/health')
      .then((r) => setServer(r?.ok ? 'online' : 'offline'))
      .catch(() => setServer('offline'));
  }, []);

  useEffect(() => {
    if (!user) return setList(null);
    api<CampaignSummary[]>('/api/campaigns')
      .then(setList)
      .catch((err) => setError(errorMessage(err)));
  }, [user]);

  const pick = (p: Panel) => {
    if (!user) return navigate('/entrar', { state: { from: '/jogar' } });
    setPanel((cur) => (cur === p ? null : p));
  };

  async function submit(e: FormEvent, action: () => Promise<CampaignSummary>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const table = await action();
      navigate(`/mesa/${table.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <header className="screen-head">
        <p className="term">&gt; modo co-op</p>
        <h1>Jogar</h1>
        <div className="screen-status">
          <span className={`server-dot ${server}`}>
            {server === 'checking' ? 'procurando servidor…' : server === 'online' ? 'servidor online' : 'servidor fora do ar'}
          </span>
          {user && (
            <span className="muted">
              {user.name} ·{' '}
              <button type="button" className="link" onClick={logout}>
                sair
              </button>
            </span>
          )}
        </div>
      </header>

      {server === 'offline' && (
        <p className="notice">
          Não encontrei o servidor das mesas. Para jogar hoje, o mestre abre o <b>UCOP.exe</b> no computador dele e manda o link
          para o grupo. A aba <Link to="/personagens">Personagens</Link> funciona sem servidor.
        </p>
      )}
      {error && <p className="error">{error}</p>}

      <div className="tiles">
        <button type="button" className={`tile${panel === 'criar' ? ' active' : ''}`} onClick={() => pick('criar')} disabled={server !== 'online'}>
          <span className="tile-tag">mestre</span>
          <span className="tile-title">Criar mesa</span>
          <span className="tile-text">Abra uma mesa, monte o tabuleiro e convide o grupo com um código.</span>
          <span className="tile-go">▶ start</span>
        </button>
        <button type="button" className={`tile player${panel === 'entrar' ? ' active' : ''}`} onClick={() => pick('entrar')} disabled={server !== 'online'}>
          <span className="tile-tag">jogador</span>
          <span className="tile-title">Entrar em mesa</span>
          <span className="tile-text">Recebeu um código do mestre? Entre na party e jogue.</span>
          <span className="tile-go">▶ join</span>
        </button>
      </div>

      {panel === 'criar' && (
        <form
          className="panel-box stack"
          onSubmit={(e) =>
            submit(e, () => api<CampaignSummary>('/api/campaigns', { body: { name, system, determination: system === 'op1' && determination } }))
          }
        >
          <label>
            Nome da mesa
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoFocus />
          </label>
          <label>
            Sistema das fichas
            <select value={system} onChange={(e) => setSystem(e.target.value as GameSystem)}>
              {(Object.keys(SYSTEM_LABELS) as GameSystem[]).map((s) => (
                <option key={s} value={s}>
                  {SYSTEM_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          {system === 'op1' && (
            <label className="check">
              <input type="checkbox" checked={determination} onChange={(e) => setDetermination(e.target.checked)} /> Regra de Determinação
            </label>
          )}
          <button className="primary" disabled={busy}>
            Criar e abrir
          </button>
        </form>
      )}
      {panel === 'entrar' && (
        <form className="panel-box stack" onSubmit={(e) => submit(e, () => api<CampaignSummary>('/api/campaigns/join', { body: { inviteCode: code } }))}>
          <label>
            Código de convite
            <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7QX2M" required autoFocus />
          </label>
          <button className="primary" disabled={busy}>
            Entrar na mesa
          </button>
        </form>
      )}

      {user && list && list.length > 0 && (
        <section>
          <h2>Suas mesas</h2>
          <ul className="slots">
            {list.map((c) => (
              <li key={c.id} className="slot">
                <span className="slot-label">{c.role === 'gm' ? 'mestre' : 'jogador'}</span>
                <strong>{c.name}</strong>
                <span className="muted small">
                  {SYSTEM_LABELS[c.system]} · {c.memberCount} {c.memberCount === 1 ? 'membro' : 'membros'}
                </span>
                {c.inviteCode && (
                  <span className="small">
                    código <code>{c.inviteCode}</code> <CopyButton text={c.inviteCode} />
                  </span>
                )}
                <Link className="button primary" to={`/mesa/${c.id}`}>
                  Continuar
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
