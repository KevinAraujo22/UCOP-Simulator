import { useGame } from '@client/game';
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

/** Só o mestre vê: lembra a mesa de uma habilidade/ritual (aparece no chat de dados). */
export function PingButton({ sheetId, kind, itemId }: { sheetId: string; kind: 'ability' | 'ritual' | 'catalog'; itemId: string }) {
  const { role, pingAbility, flash } = useGame();
  if (role !== 'gm') return null;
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
