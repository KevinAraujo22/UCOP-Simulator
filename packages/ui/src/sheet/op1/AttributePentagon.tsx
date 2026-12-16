import { OP1_ATTR_LABELS, type Op1Attr } from '@ucop/shared';

// ---------------------------------------------------------------------------
// Pentágono de atributos
// ---------------------------------------------------------------------------
const PENTAGON: { attr: Op1Attr; x: number; y: number }[] = [
  { attr: 'agi', x: 50, y: 12 },
  { attr: 'int', x: 86, y: 40 },
  { attr: 'vig', x: 72, y: 84 },
  { attr: 'pre', x: 28, y: 84 },
  { attr: 'for', x: 14, y: 40 },
];

export function AttributePentagon({
  values,
  editing,
  onChange,
  onRoll,
}: {
  values: Record<Op1Attr, number>;
  editing: boolean;
  onChange(attr: Op1Attr, v: number): void;
  onRoll(attr: Op1Attr): void;
}) {
  return (
    <div className="pentagon">
      <svg viewBox="0 0 100 100" className="pentagon-lines" aria-hidden>
        <polygon points="50,12 86,40 72,84 28,84 14,40" fill="none" stroke="currentColor" strokeWidth="0.8" />
        <circle cx="50" cy="52" r="20" fill="currentColor" opacity="0.12" />
      </svg>
      <div className="pentagon-center">ATRIBUTOS</div>
      {PENTAGON.map(({ attr, x, y }) => (
        <div key={attr} className="attr-node" style={{ left: `${x}%`, top: `${y}%` }}>
          {editing ? (
            <div className="attr-editor">
              <button type="button" onClick={() => onChange(attr, Math.max(0, values[attr] - 1))} aria-label={`Diminuir ${attr}`}>
                −
              </button>
              <strong>{values[attr]}</strong>
              <button type="button" onClick={() => onChange(attr, Math.min(7, values[attr] + 1))} aria-label={`Aumentar ${attr}`}>
                +
              </button>
            </div>
          ) : (
            <button type="button" className="attr-value" onClick={() => onRoll(attr)} title={`Rolar ${OP1_ATTR_LABELS[attr].name}`}>
              {values[attr]}
            </button>
          )}
          <span className="attr-name">{OP1_ATTR_LABELS[attr].name}</span>
          <span className="attr-short">{OP1_ATTR_LABELS[attr].short}</span>
        </div>
      ))}
    </div>
  );
}
