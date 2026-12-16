import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { GameContext } from '@client/game';
import { DiceOverlay, RollLog } from '@ui/dice/Rolls';
import { LicenseSeal } from '@ui/common/LicenseSeal';
import { SheetsPanel, SheetWindow } from '@ui/sheet/SheetWindow';
import { setOrientation } from '../orientation';
import { setOfflineMode } from '../server';
import { getOfflineTable } from '@client/offline/engine';
import { useOfflineGame } from '@client/offline/useOfflineGame';

type Tab = 'fichas' | 'dados' | 'ajustes';

/**
 * Mesa offline no celular: fichas de Ordem 1, rolagens e rituais sem servidor.
 * Reaproveita as mesmas telas da mesa online; o "servidor" é o OfflineTable local.
 */
export function OfflinePage() {
  const { snap, ctx, flash, notice, openSheet, setOpenId: setOpenSheetId } = useOfflineGame({ setOrientation });
  const [tab, setTab] = useState<Tab>('fichas');
  const go = (t: Tab) => {
    setOpenSheetId(null);
    setTab(t);
  };

  return (
    <div className="mobile-table">
      <header className="mobile-top">
        <Link to="/conectar" className="button small" aria-label="Sair do modo offline" onClick={() => setOfflineMode(false)}>
          ←
        </Link>
        <strong className="grow ellipsis">Mesa offline · Ordem 1</strong>
      </header>

      <main className="mobile-body">
        <GameContext.Provider value={ctx}>
          {openSheet ? (
            <div className="mobile-sheet">
              <SheetWindow key={openSheet.id} sheet={openSheet} onClose={() => setOpenSheetId(null)} />
            </div>
          ) : tab === 'fichas' ? (
            <SheetsPanel />
          ) : tab === 'dados' ? (
            <RollLog rolls={snap.rolls} isGm={false} secret={false} onSecret={() => {}} onRoll={(e) => void ctx.rollExpr(e, 'Rolagem livre')} />
          ) : (
            <OfflineSettingsPanel flash={flash} />
          )}
        </GameContext.Provider>
        {notice && <div className="toast">{notice}</div>}
      </main>

      <nav className="mobile-tabs">
        <button type="button" className={tab === 'fichas' && !openSheet ? 'active' : ''} onClick={() => go('fichas')}>
          <span aria-hidden>☰</span>
          Fichas
        </button>
        <button type="button" className={tab === 'dados' && !openSheet ? 'active' : ''} onClick={() => go('dados')}>
          <span aria-hidden>⬢</span>
          Dados
        </button>
        <button type="button" className={tab === 'ajustes' && !openSheet ? 'active' : ''} onClick={() => go('ajustes')}>
          <span aria-hidden>⚙</span>
          Ajustes
        </button>
      </nav>

      <DiceOverlay rolls={snap.rolls} dice3d={false} />
    </div>
  );
}

function OfflineSettingsPanel({ flash }: { flash(msg: string): void }) {
  const table = getOfflineTable();
  const snap = useSyncExternalStore(table.subscribe, table.getSnapshot);
  const [name, setName] = useState(snap.settings.playerName);
  const [backup, setBackup] = useState('');

  const run = (fn: () => void) => {
    try {
      fn();
    } catch (err) {
      flash(err instanceof Error ? err.message : String(err));
    }
  };

  const copyBackup = async () => {
    const text = table.exportBackup();
    setBackup(text);
    try {
      await navigator.clipboard.writeText(text);
      flash('Backup copiado. Guarde o texto num lugar seguro.');
    } catch {
      flash('Não deu para copiar sozinho: selecione o texto abaixo e copie.');
    }
  };

  return (
    <div className="panel">
      <section>
        <h3>Jogador</h3>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => table.setSettings({ playerName: name }));
            flash('Nome salvo.');
          }}
        >
          <input className="grow" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Seu nome" />
          <button>Salvar</button>
        </form>
      </section>

      <section>
        <h3>Backup das fichas</h3>
        <p className="muted small">
          As fichas ficam só neste aparelho. Copie o backup para guardar ou levar para outro celular, e cole aqui para restaurar.
        </p>
        <div className="row wrap">
          <button type="button" onClick={() => void copyBackup()}>
            Copiar backup
          </button>
          <button
            type="button"
            disabled={!backup.trim()}
            onClick={() =>
              run(() => {
                const n = table.importBackup(backup);
                setBackup('');
                flash(`${n} ficha(s) importada(s).`);
              })
            }
          >
            Importar o texto colado
          </button>
        </div>
        <textarea
          className="mono offline-backup"
          value={backup}
          onChange={(e) => setBackup(e.target.value)}
          placeholder="Cole aqui um backup para importar"
          rows={4}
          aria-label="Texto do backup"
        />
      </section>

      <section>
        <h3>Rolagens</h3>
        <button
          type="button"
          className="danger"
          disabled={!snap.rolls.length}
          onClick={() => window.confirm('Apagar o histórico de rolagens deste aparelho?') && run(() => table.clearRolls())}
        >
          Limpar histórico ({snap.rolls.length})
        </button>
      </section>

      <LicenseSeal />
    </div>
  );
}
