import { useEffect, useState, type FormEvent } from 'react';
import { clamp, LIMITS, type Scene } from '@ucop/shared';
import { api, uploadImage } from '@client/api';
import { Run, NumberField } from './fields';

// ---------------------------------------------------------------------------
// Ajustes da cena aberta: grade, tamanho, fundo
// ---------------------------------------------------------------------------
export function SceneSettings({
  scene,
  campaignId,
  isActive,
  onSaved,
  onDeleted,
  run,
}: {
  scene: Scene;
  campaignId: string;
  isActive: boolean;
  onSaved(scene: Scene): void;
  onDeleted(): void;
  run: Run;
}) {
  const [name, setName] = useState(scene.name);
  const [gridSize, setGridSize] = useState(scene.gridSize);
  const [width, setWidth] = useState(scene.width);
  const [height, setHeight] = useState(scene.height);
  const [uploading, setUploading] = useState(false);

  // Mantém o formulário em dia com alterações vindas do servidor.
  useEffect(() => {
    setName(scene.name);
    setGridSize(scene.gridSize);
    setWidth(scene.width);
    setHeight(scene.height);
  }, [scene]);

  const patch = (body: Partial<Scene>) =>
    run(async () => onSaved(await api<Scene>(`/api/scenes/${scene.id}`, { method: 'PATCH', body })));

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    void patch({ name, gridSize, width, height });
  };

  const onBackground = (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    void run(async () => {
      const url = await uploadImage(campaignId, file);
      await api<Scene>(`/api/scenes/${scene.id}`, { method: 'PATCH', body: { backgroundUrl: url } }).then(onSaved);
    }).finally(() => setUploading(false));
  };

  /** Calcula colunas/linhas para que a imagem caiba na grade atual. */
  const fitToImage = () => {
    if (!scene.backgroundUrl) return;
    const img = new Image();
    img.onload = () => {
      const w = clamp(Math.round(img.naturalWidth / gridSize), LIMITS.sceneCells.min, LIMITS.sceneCells.max);
      const h = clamp(Math.round(img.naturalHeight / gridSize), LIMITS.sceneCells.min, LIMITS.sceneCells.max);
      void patch({ width: w, height: h, gridSize });
    };
    img.src = scene.backgroundUrl;
  };

  const onDelete = () => {
    if (!window.confirm(`Excluir a cena "${scene.name}" e todos os tokens dela? Isso não pode ser desfeito.`)) return;
    void run(async () => {
      await api(`/api/scenes/${scene.id}`, { method: 'DELETE' });
      onDeleted();
    });
  };

  return (
    <section>
      <h3>
        Cena aberta {isActive ? <span className="badge active">ativa</span> : <span className="badge">rascunho</span>}
      </h3>
      <form className="stack compact" onSubmit={onSave}>
        <label>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <div className="row">
          <NumberField label="Colunas" value={width} onChange={setWidth} {...LIMITS.sceneCells} />
          <NumberField label="Linhas" value={height} onChange={setHeight} {...LIMITS.sceneCells} />
          <NumberField label="Célula (px)" value={gridSize} onChange={setGridSize} {...LIMITS.gridSize} />
        </div>
        <button className="primary">Salvar grade e tamanho</button>
      </form>

      <div className="stack compact">
        <label className="file-input">
          {uploading ? 'Enviando…' : scene.backgroundUrl ? 'Trocar imagem de fundo' : 'Enviar imagem de fundo'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={uploading}
            onChange={(e) => {
              onBackground(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {scene.backgroundUrl && (
          <div className="row">
            <button type="button" className="small" onClick={fitToImage} title="Ajusta colunas/linhas ao tamanho da imagem">
              Ajustar ao tamanho da imagem
            </button>
            <button type="button" className="small" onClick={() => void patch({ backgroundUrl: null })}>
              Remover fundo
            </button>
          </div>
        )}
        <button type="button" className="danger small" onClick={onDelete}>
          Excluir cena
        </button>
      </div>
    </section>
  );
}
