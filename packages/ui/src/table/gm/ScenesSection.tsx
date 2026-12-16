import { useState, type FormEvent } from 'react';
import { LIMITS, type Scene } from '@ucop/shared';
import { api } from '@client/api';
import { GmPanelProps } from './GmPanel';
import { Run, NumberField } from './fields';

// ---------------------------------------------------------------------------
// Cenas: listar, criar, abrir e ativar
// ---------------------------------------------------------------------------
export function ScenesSection({
  campaign,
  scenes,
  activeSceneId,
  view,
  onViewScene,
  activate,
  run,
}: GmPanelProps & { activate(id: string | null): Promise<void>; run: Run }) {
  const campaignId = campaign.id;
  const [name, setName] = useState('');
  const [width, setWidth] = useState(20);
  const [height, setHeight] = useState(15);
  const [gridSize, setGridSize] = useState(70);

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const scene = await api<Scene>(`/api/campaigns/${campaignId}/scenes`, {
        body: { name, width, height, gridSize },
      });
      setName('');
      onViewScene(scene.id);
    });
  };

  return (
    <section>
      <h3>Cenas</h3>
      {scenes.length === 0 && <p className="muted small">Nenhuma cena ainda.</p>}
      <ul className="plain scene-list">
        {scenes.map((s) => (
          <li key={s.id} className={`row scene-item ${view?.scene.id === s.id ? 'current' : ''}`}>
            <button className="link grow left" onClick={() => onViewScene(s.id)} title="Abrir esta cena no tabuleiro">
              {s.name}
            </button>
            {s.id === activeSceneId ? (
              <>
                <span className="badge active">ativa</span>
                <button className="small" onClick={() => void activate(null)} title="Os jogadores deixam de ver a cena">
                  Desativar
                </button>
              </>
            ) : (
              <button className="small" onClick={() => void activate(s.id)} title="Mostrar esta cena aos jogadores">
                Ativar
              </button>
            )}
          </li>
        ))}
      </ul>

      <form className="stack compact" onSubmit={onCreate}>
        <input placeholder="Nome da nova cena" value={name} onChange={(e) => setName(e.target.value)} required />
        <div className="row">
          <NumberField label="Colunas" value={width} onChange={setWidth} {...LIMITS.sceneCells} />
          <NumberField label="Linhas" value={height} onChange={setHeight} {...LIMITS.sceneCells} />
          <NumberField label="Célula (px)" value={gridSize} onChange={setGridSize} {...LIMITS.gridSize} />
        </div>
        <button className="primary">Criar cena</button>
      </form>
    </section>
  );
}
