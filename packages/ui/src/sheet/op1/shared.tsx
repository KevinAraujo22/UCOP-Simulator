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
