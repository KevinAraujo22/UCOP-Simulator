import { type Member } from '@ucop/shared';

export type Run = (action: () => Promise<unknown>) => Promise<void>;

// ---------------------------------------------------------------------------
// Campos auxiliares
// ---------------------------------------------------------------------------
export function OwnerSelect({ players, value, onChange }: { players: Member[]; value: string; onChange(v: string): void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">— só o mestre —</option>
      {players.map((p) => (
        <option key={p.userId} value={p.userId}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange(v: number): void;
  min: number;
  max: number;
}) {
  return (
    <label className="number-field">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        required
      />
    </label>
  );
}
