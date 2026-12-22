import { useEffect, useState, type FormEvent } from 'react';
import { LIMITS, type Scene, type SceneState } from '@ucop/shared';
import { api, errorMessage } from '@client/api';
import { unwrap, type GameSocket } from '@client/socket';
import { SceneSettings } from './SceneSettings';
import { NumberField, type Run } from './fields';

/** Ícone do botão de cenas: páginas empilhadas. */
export function ScenesIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="8" y="3" width="8" height="1.8" rx="0.9" />
      <rect x="6" y="6.4" width="12" height="1.8" rx="0.9" />
      <rect x="4" y="10" width="16" height="11" rx="2" />
    </svg>
  );
}

interface ScenesPanelProps {
  socket: GameSocket;
  campaignId: string;
  scenes: Scene[];
  activeSceneId: string | null;
  view: SceneState | null;
  onViewScene(sceneId: string | null): void;
  onSceneSaved(scene: Scene): void;
  onClose(): void;
  flash(message: string): void;
}

/** Mestre: cenas em cartões (abrir, ativar, criar) e os ajustes da cena aberta. */
export function ScenesPanel({ socket, campaignId, scenes, activeSceneId, view, onViewScene, onSceneSaved, onClose, flash }: ScenesPanelProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [width, setWidth] = useState(20);
  const [height, setHeight] = useState(15);
  const [gridSize, setGridSize] = useState(70);
  const showForm = adding || scenes.length === 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run: Run = async (action) => {
    try {
      await action();
    } catch (err) {
      flash(errorMessage(err));
    }
  };

  const activate = (sceneId: string | null) =>
    run(async () => unwrap(await socket.emitWithAck('scene:activate', sceneId)));

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const scene = await api<Scene>(`/api/campaigns/${campaignId}/scenes`, {
        body: { name, width, height, gridSize },
      });
      setName('');
      setAdding(false);
      onViewScene(scene.id);
    });
  };

  return (
    <div className="scenes-panel panel" role="dialog" aria-label="Cenas">
      <section>
        <div className="row">
          <h3 className="grow">Cenas</h3>
          {scenes.length > 0 && (
            <button type="button" className="small" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>
              + Adicionar
            </button>
          )}
          <button type="button" className="small" onClick={onClose} aria-label="Fechar cenas">
            ✕
          </button>
        </div>

        {scenes.length === 0 && <p className="muted small">Nenhuma cena ainda.</p>}
        {showForm && (
          <form className="stack compact" onSubmit={onCreate}>
            <input placeholder="Nome da nova cena" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            <div className="row">
              <NumberField label="Colunas" value={width} onChange={setWidth} {...LIMITS.sceneCells} />
              <NumberField label="Linhas" value={height} onChange={setHeight} {...LIMITS.sceneCells} />
              <NumberField label="Célula (px)" value={gridSize} onChange={setGridSize} {...LIMITS.gridSize} />
            </div>
            <button className="primary">Criar cena</button>
          </form>
        )}

        <ul className="scene-cards">
          {scenes.map((s) => {
            const active = s.id === activeSceneId;
            return (
              <li key={s.id} className={`scene-card ${view?.scene.id === s.id ? 'current' : ''}`}>
                <button type="button" className="scene-open" onClick={() => onViewScene(s.id)} title="Abrir esta cena no tabuleiro">
                  <span className="scene-thumb">{s.backgroundUrl && <img src={s.backgroundUrl} alt="" loading="lazy" />}</span>
                  <span className="scene-name">{s.name}</span>
                </button>
                {active && <span className="badge active">ativa</span>}
                <button
                  type="button"
                  className="small"
                  onClick={() => void activate(active ? null : s.id)}
                  title={active ? 'Os jogadores deixam de ver a cena' : 'Mostrar esta cena aos jogadores'}
                >
                  {active ? 'Desativar' : 'Ativar'}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {view && (
        <SceneSettings
          key={view.scene.id}
          scene={view.scene}
          campaignId={campaignId}
          isActive={view.scene.id === activeSceneId}
          onSaved={onSceneSaved}
          onDeleted={() => onViewScene(scenes.find((s) => s.id !== view.scene.id)?.id ?? null)}
          run={run}
        />
      )}
    </div>
  );
}
