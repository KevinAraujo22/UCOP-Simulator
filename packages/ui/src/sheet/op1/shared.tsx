import { useGame } from '@client/game';
import { OFFLINE_CAMPAIGN_ID } from '@client/offline/engine';
import { op1Derive, type Op1SheetData } from '@ucop/shared';

export const NL = String.fromCharCode(10);

// ---------------------------------------------------------------------------
// Combate
// ---------------------------------------------------------------------------
export type SetFn = <K extends keyof Op1SheetData>(key: K, value: Op1SheetData[K]) => void;

export type SetInFn = <K extends keyof Op1SheetData>(key: K, partial: Partial<Op1SheetData[K]>) => void;

export type Op1DerivedT = ReturnType<typeof op1Derive>;

export function RemoveButton({ onClick }: { onClick(): void }) {
  return (
    <div className="row end">
      <button type="button" className="link danger-link" onClick={onClick}>
        Remover
      </button>
    </div>
  );
}

/** Mestre em qualquer ficha, jogador só na própria: lembra a mesa de uma habilidade/ritual (aparece no chat de dados). */
export function PingButton({ sheetId, kind, itemId }: { sheetId: string; kind: 'ability' | 'ritual' | 'catalog'; itemId: string }) {
  const { role, userId, campaign, sheets, pingAbility, flash } = useGame();
  // Na ficha fora de uma mesa (Personagens, app offline) não há quem avisar.
  if (campaign.id === OFFLINE_CAMPAIGN_ID) return null;
  if (role !== 'gm' && sheets.find((s) => s.id === sheetId)?.ownerId !== userId) return null;
  return (
    <button
      type="button"
      className="small ping-btn"
      title="Lembrar a mesa desta habilidade"
      aria-label="Lembrar a mesa desta habilidade"
      onClick={async (e) => {
        e.stopPropagation();
        if (await pingAbility({ sheetId, kind, itemId })) flash('Lembrete enviado à mesa');
      }}
    >
      📣
    </button>
  );
}
