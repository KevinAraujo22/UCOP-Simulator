import { useState, useSyncExternalStore } from 'react';
import { SYSTEM_LABELS, type Sheet } from '@ucop/shared';
import { uploadImage } from '@client/api';
import { useGame } from '@client/game';
import { getOfflineTable, OFFLINE_USER_ID } from '@client/offline/engine';
import { unwrap } from '@client/socket';

/**
 * Personagens salvos neste navegador (aba Personagens do site), para copiar para a mesa.
 * A cópia é independente: mudanças na mesa não voltam para o personagem salvo.
 */
export function ImportLocalSheets({ ownerId }: { ownerId?: string | null }) {
  const { socket, sheets, campaign, userId, flash, openSheet } = useGame();
  const table = getOfflineTable();
  const local = useSyncExternalStore(table.subscribe, table.getSnapshot);
  const [busy, setBusy] = useState<string | null>(null);

  // Na própria mesa offline não há o que importar.
  if (userId === OFFLINE_USER_ID || local.sheets.length === 0) return null;
  const compatible = local.sheets.filter((s) => s.system === campaign.system);
  const others = local.sheets.length - compatible.length;

  async function importSheet(source: Sheet) {
    setBusy(source.id);
    let createdId: string | null = null;
    try {
      const data = { ...(source.data as unknown as Record<string, unknown>) };
      // O retrato local é uma imagem embutida: na mesa ele precisa ser enviado ao servidor.
      const portrait = data.portrait;
      if (typeof portrait === 'string' && portrait.startsWith('data:')) {
        const blob = await (await fetch(portrait)).blob();
        data.portrait = await uploadImage(campaign.id, new File([blob], 'retrato.jpg', { type: blob.type }));
      }
      if (source.system === 'op1' && data.determination === undefined && local.settings.determination) data.determination = true;
      const created = unwrap(await socket.emitWithAck('sheet:create', { name: source.name, ownerId }));
      createdId = created.id;
      unwrap(await socket.emitWithAck('sheet:update', { id: created.id, patch: data }));
      openSheet(created.id);
    } catch (err) {
      // Não deixa uma ficha vazia na mesa se a cópia falhar no meio.
      if (createdId) await socket.emitWithAck('sheet:delete', createdId);
      flash(err instanceof Error ? err.message : 'Não foi possível importar o personagem');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <h3>Meus personagens</h3>
      <p className="muted small">Salvos neste navegador. Importar cria uma cópia nesta mesa.</p>
      <ul className="plain sheet-list">
        {compatible.map((s) => {
          const already = sheets.some((t) => t.name === s.name);
          return (
            <li key={s.id} className="row">
              <span className="grow ellipsis">{s.name}</span>
              <button type="button" className="small" disabled={busy !== null} onClick={() => void importSheet(s)}>
                {busy === s.id ? 'Importando…' : already ? 'Importar de novo' : 'Importar'}
              </button>
            </li>
          );
        })}
      </ul>
      {others > 0 && (
        <p className="muted tiny">
          {others} {others === 1 ? 'personagem é' : 'personagens são'} de outro sistema: esta mesa usa {SYSTEM_LABELS[campaign.system]}.
        </p>
      )}
    </section>
  );
}
