import { useState, type FormEvent } from 'react';
import { LIMITS, type Member, type SceneState, type Sheet, type Token } from '@ucop/shared';
import { uploadImage } from '@client/api';
import { unwrap, type GameSocket } from '@client/socket';
import { Run, NumberField, OwnerSelect } from './fields';

const TOKEN_COLORS = ['#8b5cf6', '#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#14b8a6', '#64748b'];

// ---------------------------------------------------------------------------
// Tokens: adicionar, editar e remover
// ---------------------------------------------------------------------------
export function TokensSection({
  socket,
  campaignId,
  view,
  members,
  sheets,
  selectedId,
  onSelect,
  run,
}: {
  socket: GameSocket;
  campaignId: string;
  view: SceneState;
  members: Member[];
  sheets: Sheet[];
  selectedId: string | null;
  onSelect(id: string | null): void;
  run: Run;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(TOKEN_COLORS[0]);
  const [size, setSize] = useState(1);
  const [ownerId, setOwnerId] = useState<string>('');
  const [hidden, setHidden] = useState(false);
  const players = members.filter((m) => m.role === 'player');
  const selected = view.tokens.find((t) => t.id === selectedId) ?? null;

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    const { scene } = view;
    void run(async () => {
      const token = unwrap(
        await socket.emitWithAck('token:create', {
          sceneId: scene.id,
          name,
          color,
          size,
          ownerId: ownerId || null,
          hidden,
          x: Math.floor((scene.width - size) / 2),
          y: Math.floor((scene.height - size) / 2),
        }),
      );
      setName('');
      setColor(TOKEN_COLORS[(TOKEN_COLORS.indexOf(color) + 1) % TOKEN_COLORS.length]);
      onSelect(token.id);
    });
  };

  return (
    <section>
      <h3>Tokens</h3>
      <form className="stack compact" onSubmit={onAdd}>
        <div className="row">
          <input className="grow" placeholder="Nome do token" value={name} onChange={(e) => setName(e.target.value)} required />
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Cor" />
        </div>
        <div className="row">
          <NumberField label="Tamanho" value={size} onChange={setSize} {...LIMITS.tokenSize} />
          <label className="grow">
            Dono
            <OwnerSelect players={players} value={ownerId} onChange={setOwnerId} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Oculto para jogadores
        </label>
        <button className="primary">Adicionar token</button>
      </form>

      <ul className="plain token-list">
        {view.tokens.map((t) => (
          <li key={t.id} className={`row token-item ${t.id === selectedId ? 'current' : ''}`}>
            <span className="swatch" style={{ background: t.color }} />
            <button className="link grow left" onClick={() => onSelect(t.id === selectedId ? null : t.id)}>
              {t.name}
            </button>
            {t.hidden && <span className="badge">oculto</span>}
            {t.ownerId && <span className="muted small">{members.find((m) => m.userId === t.ownerId)?.name ?? '?'}</span>}
          </li>
        ))}
      </ul>

      {selected && (
        <TokenEditor
          key={selected.id}
          token={selected}
          socket={socket}
          campaignId={campaignId}
          players={players}
          sheets={sheets}
          onClose={() => onSelect(null)}
          run={run}
        />
      )}
    </section>
  );
}

function TokenEditor({
  token,
  socket,
  campaignId,
  players,
  sheets,
  onClose,
  run,
}: {
  token: Token;
  socket: GameSocket;
  campaignId: string;
  players: Member[];
  sheets: Sheet[];
  onClose(): void;
  run: Run;
}) {
  const [name, setName] = useState(token.name);
  const [color, setColor] = useState(token.color);
  const [size, setSize] = useState(token.size);
  const [ownerId, setOwnerId] = useState(token.ownerId ?? '');
  const [hidden, setHidden] = useState(token.hidden);
  const [uploading, setUploading] = useState(false);

  const update = (patch: Partial<Token>) =>
    run(async () => unwrap(await socket.emitWithAck('token:update', { id: token.id, patch })));

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    void update({ name, color, size, ownerId: ownerId || null, hidden });
  };

  const onImage = (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    void run(async () => {
      const url = await uploadImage(campaignId, file);
      unwrap(await socket.emitWithAck('token:update', { id: token.id, patch: { imageUrl: url } }));
    }).finally(() => setUploading(false));
  };

  const onDelete = () => {
    if (!window.confirm(`Remover o token "${token.name}"?`)) return;
    void run(async () => {
      unwrap(await socket.emitWithAck('token:delete', token.id));
      onClose();
    });
  };

  return (
    <form className="card stack compact token-editor" onSubmit={onSave}>
      <div className="row">
        <strong className="grow">Editar token</strong>
        <button type="button" className="link" onClick={onClose}>
          fechar
        </button>
      </div>
      <div className="row">
        <input className="grow" value={name} onChange={(e) => setName(e.target.value)} required aria-label="Nome" />
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Cor" />
      </div>
      <div className="row">
        <NumberField label="Tamanho" value={size} onChange={setSize} {...LIMITS.tokenSize} />
        <label className="grow">
          Dono
          <OwnerSelect players={players} value={ownerId} onChange={setOwnerId} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Oculto para jogadores
      </label>
      <label>
        Ficha vinculada (duplo clique no token abre)
        <select
          value={token.sheetId ?? ''}
          onChange={(e) => void update({ sheetId: e.target.value || null })}
          aria-label="Ficha vinculada"
        >
          <option value="">— nenhuma —</option>
          {sheets.map((s) => (
            <option key={s.id} value={s.id}>
              {s.system === 'creature' ? `☠ ${s.name}` : s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        <label className="file-input small grow">
          {uploading ? 'Enviando…' : token.imageUrl ? 'Trocar imagem' : 'Imagem (opcional)'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={uploading}
            onChange={(e) => {
              onImage(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {token.imageUrl && (
          <button type="button" className="small" onClick={() => void update({ imageUrl: null })}>
            Sem imagem
          </button>
        )}
      </div>
      <div className="row">
        <button className="primary grow">Salvar</button>
        <button type="button" className="danger" onClick={onDelete}>
          Remover
        </button>
      </div>
    </form>
  );
}
