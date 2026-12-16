import { useEffect, useState, type FormEvent } from 'react';
import { SYSTEM_LABELS, type Sheet } from '@ucop/shared';
import { useAssetUrl } from '@client/asset';
import { memberName, useGame } from '@client/game';
import { SHEET_DRAG_TYPE } from '../table/Board';
import { unwrap } from '@client/socket';
import { ImportLocalSheets } from './ImportLocalSheets';
import { CreatureSheetView } from './creature/CreatureSheet';
import { Op1SheetView } from './op1/Op1Sheet';
import { Op2SheetView } from './op2/Op2Sheet';

type SheetSize = 'window' | 'half' | 'full';
const SIZES: { id: SheetSize; icon: string; label: string }[] = [
  { id: 'window', icon: '▣', label: 'Janela' },
  { id: 'half', icon: '◧', label: 'Metade da tela' },
  { id: 'full', icon: '■', label: 'Tela cheia' },
];

/** Janela da ficha, aberta sobre o tabuleiro. */
export function SheetWindow({
  sheet,
  onClose,
  onPlaceToken,
}: {
  sheet: Sheet;
  onClose(): void;
  /** Mestre: cria um token desta ficha na cena aberta. */
  onPlaceToken?: (sheet: Sheet) => void;
}) {
  const { socket, role, members, flash, setOrientation } = useGame();
  const [name, setName] = useState(sheet.name);
  // Ficha ainda no passo a passo de criação: sem modo de jogo até concluir.
  const canPlay = sheet.system === 'op1' && !(sheet.data as { creating?: boolean }).creating;
  const [mode, setMode] = useState<'edit' | 'play'>(() => (canPlay && localStorage.getItem('ucop.sheetMode') === 'play' ? 'play' : 'edit'));
  const playing = canPlay && mode === 'play';
  const toggleMode = () => {
    const next = mode === 'play' ? 'edit' : 'play';
    setMode(next);
    localStorage.setItem('ucop.sheetMode', next);
  };
  // Modo de jogo deita a tela; ao sair dele (ou fechar a ficha), a rotação volta a ser livre.
  useEffect(() => {
    if (!playing) return;
    rotate(setOrientation, 'landscape');
    return () => rotate(setOrientation, 'free');
  }, [playing, setOrientation]);
  useEffect(() => {
    setName(sheet.name);
  }, [sheet.name]);
  const isGm = role === 'gm';
  const [size, setSize] = useState<SheetSize>(() => (localStorage.getItem('ucop.sheetSize') as SheetSize | null) ?? 'window');
  const resize = (next: SheetSize) => {
    setSize(next);
    localStorage.setItem('ucop.sheetSize', next);
  };

  const saveName = () => {
    const next = name.trim();
    if (!next || next === sheet.name) return setName(sheet.name);
    socket.emit('sheet:update', { id: sheet.id, name: next }, (res) => !res.ok && flash(res.error));
  };

  const remove = () => {
    if (!window.confirm(`Excluir a ficha "${sheet.name}"? Isso não pode ser desfeito.`)) return;
    socket.emit('sheet:delete', sheet.id, (res) => (res.ok ? onClose() : flash(res.error)));
  };

  return (
    <div className={`sheet-window size-${size}${playing ? ' play-mode' : ''}`} role="dialog" aria-label={`Ficha de ${sheet.name}`}>
      <div className="sheet-titlebar">
        <input
          className="sheet-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-label="Nome do personagem"
          maxLength={80}
        />
        <span className="badge">{sheet.system === 'creature' ? 'Criatura' : SYSTEM_LABELS[sheet.system]}</span>
        {isGm && sheet.system !== 'creature' ? (
          <select
            value={sheet.ownerId ?? ''}
            onChange={(e) =>
              socket.emit('sheet:update', { id: sheet.id, ownerId: e.target.value || null }, (res) => !res.ok && flash(res.error))
            }
            aria-label="Dono da ficha"
          >
            <option value="">NPC (só o mestre)</option>
            {members
              .filter((m) => m.role === 'player')
              .map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
          </select>
        ) : (
          sheet.system !== 'creature' && <span className="muted small">Jogador: {memberName(members, sheet.ownerId)}</span>
        )}
        <span className="spacer" />
        {canPlay && (
          <button type="button" className={`small mode-toggle${playing ? ' primary' : ''}`} onClick={toggleMode} title={playing ? 'Voltar a editar a ficha' : 'Ficha compacta para jogar, na horizontal'}>
            {playing ? '✎ Editar' : '▶ Modo de jogo'}
          </button>
        )}
        {isGm && onPlaceToken && (
          <button type="button" className="small" onClick={() => onPlaceToken(sheet)} title="Cria um token ligado a esta ficha na cena aberta">
            Pôr no mapa
          </button>
        )}
        <span className="sheet-sizes" role="group" aria-label="Tamanho da ficha">
          {SIZES.map((s) => (
            <button key={s.id} type="button" className={`small${size === s.id ? ' primary' : ''}`} onClick={() => resize(s.id)} title={s.label} aria-label={s.label} aria-pressed={size === s.id}>
              {s.icon}
            </button>
          ))}
        </span>
        <button type="button" className="small danger" onClick={remove}>
          Excluir
        </button>
        <button type="button" className="small" onClick={onClose} aria-label="Fechar ficha">
          ✕
        </button>
      </div>
      <div className="sheet-scroll">
        {sheet.system === 'op1' && <Op1SheetView sheet={sheet} mode={playing ? 'play' : 'edit'} />}
        {sheet.system === 'op2' && <Op2SheetView sheet={sheet} />}
        {sheet.system === 'creature' && <CreatureSheetView sheet={sheet} />}
      </div>
    </div>
  );
}

function rotate(custom: ((o: 'landscape' | 'free') => void) | undefined, o: 'landscape' | 'free') {
  if (custom) return custom(o);
  // Navegador: só funciona em tela cheia em alguns celulares; nos outros, ignora.
  const so = screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> };
  try {
    if (o === 'landscape') void so.lock?.('landscape')?.catch(() => {});
    else so.unlock?.();
  } catch {
    /* sem suporte */
  }
}

function SheetAvatar({ sheet }: { sheet: Sheet }) {
  const src = useAssetUrl((sheet.data as { portrait?: string | null }).portrait);
  return src ? <img src={src} alt="" /> : <span className="sheet-avatar">{sheet.name.slice(0, 1).toUpperCase()}</span>;
}

/** Lista de fichas (personagens ou criaturas) com criação. */
export function SheetsPanel({ creatures = false }: { creatures?: boolean }) {
  const { socket, role, members, sheets, campaign, flash, openSheet, userId } = useGame();
  const [name, setName] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const isGm = role === 'gm';
  const list = sheets.filter((s) => (creatures ? s.system === 'creature' : s.system !== 'creature'));

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    void socket
      .emitWithAck('sheet:create', { name, ownerId: isGm && !creatures ? ownerId || null : undefined, creature: creatures })
      .then((res) => {
        const sheet = unwrap(res);
        setName('');
        openSheet(sheet.id);
      })
      .catch((err: Error) => flash(err.message));
  };

  return (
    <div className="panel">
      <section>
        <h3>{creatures ? 'Criaturas e ameaças' : 'Fichas'}</h3>
        {!creatures && <p className="muted small">Sistema da campanha: {SYSTEM_LABELS[campaign.system]}</p>}
        {list.length === 0 && (
          <p className="muted small">{creatures ? 'Nenhuma criatura ainda.' : isGm ? 'Nenhuma ficha ainda.' : 'Você ainda não tem ficha.'}</p>
        )}
        <ul className="plain sheet-list">
          {list.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="sheet-item"
                onClick={() => openSheet(s.id)}
                draggable={isGm || s.ownerId === userId}
                title={isGm || s.ownerId === userId ? 'Clique para abrir · arraste para o mapa para criar o token' : undefined}
                onDragStart={(e) => {
                  e.dataTransfer.setData(SHEET_DRAG_TYPE, s.id);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
              >
                <SheetAvatar sheet={s} />
                <span className="grow left">
                  <strong>{s.name}</strong>
                  <span className="muted small">
                    {s.system === 'creature' ? 'Criatura' : memberName(members, s.ownerId)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {!creatures && <ImportLocalSheets ownerId={isGm ? ownerId || null : undefined} />}
      <section>
        <form className="stack compact" onSubmit={onCreate}>
          <input
            placeholder={creatures ? 'Nome da criatura' : 'Nome do personagem'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
          />
          {isGm && !creatures && (
            <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label="Dono da ficha">
              <option value="">NPC (só o mestre)</option>
              {members
                .filter((m) => m.role === 'player')
                .map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
            </select>
          )}
          <button className="primary">{creatures ? 'Nova criatura' : 'Nova ficha'}</button>
        </form>
      </section>
    </div>
  );
}
