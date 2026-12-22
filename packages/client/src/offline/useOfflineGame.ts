import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import type { GameContextValue } from '../game';
import { getOfflineTable, imageToPortrait, OFFLINE_USER_ID, type OfflineTable } from './engine';

/**
 * A "mesa" local (site e app sem servidor): estado, avisos e o contexto que as fichas usam.
 * Com login, o site passa a mesa da conta (AccountTable) no lugar da do aparelho.
 */
export function useOfflineGame<T extends OfflineTable = OfflineTable>(extra?: Partial<GameContextValue>, custom?: T) {
  const table = custom ?? getOfflineTable();
  const snap = useSyncExternalStore(table.subscribe, table.getSnapshot);
  const socket = useMemo(() => table.createSocket(), [table]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((m) => (m === msg ? null : m)), Math.max(3500, msg.length * 60));
  }, []);

  const setOrientation = extra?.setOrientation;
  const ctx = useMemo<GameContextValue>(
    () => ({
      socket,
      campaign: snap.campaign,
      role: 'player',
      userId: OFFLINE_USER_ID,
      members: snap.members,
      sheets: snap.sheets,
      setOrientation,
      flash,
      openSheet: setOpenId,
      rollExpr: async (expression, label) => {
        const res = await socket.emitWithAck('roll', { type: 'expr', expression, label });
        if (!res.ok) flash(res.error);
        return res.ok ? res.data : null;
      },
      rollOp2: async (dice, fear, label) => {
        const res = await socket.emitWithAck('roll', { type: 'op2', dice, fear, label });
        if (!res.ok) flash(res.error);
        return res.ok ? res.data : null;
      },
      pingAbility: async (input) => {
        const res = await socket.emitWithAck('ability:ping', input);
        if (!res.ok) flash(res.error);
        return res.ok ? res.data : null;
      },
      castRitual: async (input) => {
        const res = await socket.emitWithAck('ritual:cast', input);
        if (!res.ok) flash(res.error);
        return res.ok ? res.data : null;
      },
      uploadImage: imageToPortrait,
    }),
    [socket, snap, flash, setOrientation],
  );

  const openSheet = snap.sheets.find((s) => s.id === openId) ?? null;
  return { table, snap, socket, ctx, flash, notice, openSheet, setOpenId };
}
