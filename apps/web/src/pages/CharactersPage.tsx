import { useEffect, useState, useSyncExternalStore, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { OP1_CLASSES, type Op1SheetData, type Sheet } from '@ucop/shared';
import { getAccountTable, type AccountTable } from '@client/account/table';
import { useAssetUrl } from '@client/asset';
import { useAuth } from '@client/auth';
import { DiceOverlay } from '@ui/dice/Rolls';
import { SheetWindow } from '@ui/sheet/SheetWindow';
import { GameContext } from '@client/game';
import { getOfflineTable } from '@client/offline/engine';
import { useOfflineGame } from '@client/offline/useOfflineGame';
import { CrisImportPanel } from '../components/CrisImportPanel';

type System = 'op1' | 'op2';
const SYSTEMS: { id: System; name: string; text: string }[] = [
  { id: 'op1', name: 'Ordem 1', text: 'Passo a passo de criação: atributos, origem e classe.' },
  { id: 'op2', name: 'Ordem 2', text: 'Ficha do playtest, com dados por atributo e perícia.' },
];

/**
 * Aba Personagens: cria e joga com fichas sem precisar de mesa. Com login elas ficam na
 * conta (abrem em qualquer aparelho); sem login, só neste navegador.
 */
export function CharactersPage() {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen muted">Carregando…</div>;
  return <Characters key={user?.id ?? 'local'} account={user ? getAccountTable(user) : null} />;
}

function Characters({ account }: { account: AccountTable | null }) {
  const { table, snap, ctx, flash, notice, openSheet: open, setOpenId } = useOfflineGame(undefined, account ?? getOfflineTable());
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [system, setSystem] = useState<System>('op1');
  const [fromCris, setFromCris] = useState(false);

  useEffect(() => {
    if (!account) return;
    account.onMessage = flash;
    void account.refresh(true);
    return () => {
      account.onMessage = () => {};
    };
  }, [account, flash]);

  const download = () => {
    const url = URL.createObjectURL(new Blob([table.exportBackup()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `ucop-personagens-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const n = table.importBackup(await file.text());
      flash(n === 1 ? '1 personagem importado.' : `${n} personagens importados.`);
    } catch (err) {
      flash(err instanceof Error ? err.message : String(err));
    } finally {
      input.value = '';
    }
  };

  const status = useSyncExternalStore(table.subscribe, () => account?.getStatus() ?? null);
  const ready = status !== 'loading' && status !== 'failed';

  const create = (e: FormEvent) => {
    e.preventDefault();
    try {
      const sheet = table.createSheet({ name }, system);
      setName('');
      setCreating(false);
      setOpenId(sheet.id);
    } catch (err) {
      flash(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <GameContext.Provider value={ctx}>
      {open ? (
        <div className="site-sheet">
          <SheetWindow key={open.id} sheet={open} onClose={() => setOpenId(null)} />
          {(status === 'offline' || status === 'expired') && (
            <div className="sync-alert">
              <SaveStatus account={account} />
            </div>
          )}
        </div>
      ) : (
        <div className="screen">
          <header className="screen-head">
            <p className="term">&gt; selecione seu agente</p>
            <h1>Personagens</h1>
            <div className="screen-status">
              <SaveStatus account={account} />
            </div>
          </header>

          {account && ready && <LocalSheetsNotice account={account} />}

          <ul className="slots">
            {snap.sheets.map((s, i) => (
              <li key={s.id}>
                <CharacterSlot sheet={s} index={i} onOpen={() => setOpenId(s.id)} />
              </li>
            ))}
            {ready && (
              <li>
                <button type="button" className="slot empty" onClick={() => setCreating(true)} aria-expanded={creating}>
                  <span className="slot-plus">+</span>
                  <span>Novo personagem</span>
                </button>
              </li>
            )}
          </ul>

          {ready && creating && (
            <form className="panel-box stack" onSubmit={create}>
              <div className="cartridges" role="radiogroup" aria-label="Sistema">
                {SYSTEMS.map((s) => (
                  <button key={s.id} type="button" role="radio" aria-checked={system === s.id} className={`cartridge${system === s.id ? ' active' : ''}`} onClick={() => setSystem(s.id)}>
                    <strong>{s.name}</strong>
                    <span>{s.text}</span>
                  </button>
                ))}
              </div>
              <label>
                Nome do personagem
                <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoFocus />
              </label>
              <div className="row">
                <button className="primary">▶ Começar</button>
                <button type="button" onClick={() => setCreating(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {ready && (
            <div className="row wrap">
              <button type="button" onClick={download} disabled={snap.sheets.length === 0}>
                Baixar cópia
              </button>
              <label className="button file-button">
                Importar arquivo
                <input type="file" accept="application/json,.json" onChange={(e) => void upload(e)} />
              </label>
              <button type="button" onClick={() => setFromCris((v) => !v)} aria-expanded={fromCris}>
                Importar do C.R.I.S.
              </button>
            </div>
          )}

          {ready && fromCris && (
            <CrisImportPanel
              existing={snap.sheets}
              onImport={(sheets) => table.importBackup(JSON.stringify({ sheets }))}
              onClose={() => setFromCris(false)}
            />
          )}
        </div>
      )}
      {notice && <div className="toast">{notice}</div>}
      <DiceOverlay rolls={snap.rolls} />
    </GameContext.Provider>
  );
}

/** Onde as fichas estão sendo guardadas e se já foram salvas. */
function SaveStatus({ account }: { account: AccountTable | null }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const table = account ?? getOfflineTable();
  const status = useSyncExternalStore(table.subscribe, () => account?.getStatus() ?? null);
  const enter = () => navigate('/entrar', { state: { from: '/personagens' } });

  if (!account)
    return (
      <span className="muted">
        Salvos só neste navegador.{' '}
        <button type="button" className="link" onClick={enter}>
          Entrar para salvar na conta
        </button>
      </span>
    );
  return (
    <span className={status === 'offline' || status === 'expired' || status === 'failed' ? 'sync-problem' : 'muted'} role="status">
      {status === 'loading' && 'Carregando os seus personagens…'}
      {status === 'saving' && 'Salvando…'}
      {status === 'saved' && `Salvos na conta de ${user?.name ?? 'você'}.`}
      {status === 'offline' && 'Sem conexão com o servidor. Não feche a página: vou tentar salvar de novo.'}
      {status === 'failed' && (
        <>
          Não consegui carregar os personagens da conta.{' '}
          <button type="button" className="link" onClick={() => void account.refresh(true)}>
            Tentar de novo
          </button>
        </>
      )}
      {status === 'expired' && (
        <>
          A sua sessão expirou.{' '}
          <button
            type="button"
            className="link"
            onClick={() => {
              logout();
              enter();
            }}
          >
            Entrar de novo
          </button>
        </>
      )}
    </span>
  );
}

/** Fichas criadas sem login neste navegador que ainda não estão na conta. */
function LocalSheetsNotice({ account }: { account: AccountTable }) {
  const localTable = getOfflineTable();
  const local = useSyncExternalStore(localTable.subscribe, localTable.getSnapshot);
  const mine = useSyncExternalStore(account.subscribe, account.getSnapshot);
  const missing = local.sheets.filter((s) => !mine.sheets.some((m) => m.id === s.id));
  if (missing.length === 0) return null;
  const one = missing.length === 1;
  return (
    <div className="notice local-notice">
      <span>
        {one ? 'Há 1 personagem salvo' : `Há ${missing.length} personagens salvos`} só neste navegador:{' '}
        <b>{missing.map((s) => s.name).join(', ')}</b>.
      </span>
      <button type="button" className="primary" onClick={() => account.addSheets(missing)}>
        {one ? 'Enviar para a conta' : 'Enviar todos para a conta'}
      </button>
    </div>
  );
}

function CharacterSlot({ sheet, index, onOpen }: { sheet: Sheet; index: number; onOpen(): void }) {
  const data = sheet.data as Partial<Op1SheetData> & { portrait?: string | null };
  const portrait = useAssetUrl(data.portrait);
  const detail =
    sheet.system === 'op2'
      ? 'Ordem 2 · playtest'
      : data.creating
        ? 'Criação em andamento'
        : `${OP1_CLASSES[data.classId ?? 'combatente'].name} · ${data.classId === 'sobrevivente' ? `${data.stage}º estágio` : `NEX ${data.nex}%`}`;
  return (
    <button type="button" className="slot" onClick={onOpen}>
      <span className="slot-label">slot {String(index + 1).padStart(2, '0')}</span>
      {portrait ? <img src={portrait} alt="" /> : <span className="slot-avatar">{sheet.name.slice(0, 1).toUpperCase()}</span>}
      <strong>{sheet.name}</strong>
      <span className="muted small">{detail}</span>
    </button>
  );
}
