interface Props {
  determination: boolean;
  /** 0 = regra desligada. */
  xpLevel: number;
  /** NEX atual, para sugerir o nível ao ligar a regra. */
  nex: number;
  /** Sobrevivente evolui por estágios: não usa Nível de Experiência. */
  survivor: boolean;
  onDetermination(value: boolean): void;
  onXpLevel(value: number): void;
}

/** Regras opcionais de Sobrevivendo ao Horror, escolhidas por personagem. */
export function OptionalRules({ determination, xpLevel, nex, survivor, onDetermination, onXpLevel }: Props) {
  const on = [determination && 'Determinação', !survivor && xpLevel > 0 && 'Nível de Experiência'].filter(Boolean);
  return (
    <details className="optional-rules">
      <summary>
        Regras opcionais <span className="muted small">{on.join(' · ') || 'nenhuma ligada'}</span>
      </summary>
      {!survivor && (
        <Rule
          title="NEX e Experiência"
          text="Separa o Nível de Experiência do NEX."
          value={xpLevel > 0}
          onChange={(v) => onXpLevel(v ? Math.max(1, Math.floor(nex / 5)) : 0)}
        />
      )}
      <Rule title="Jogando sem Sanidade" text="Troca as barras de Sanidade e Esforço pela de Determinação." value={determination} onChange={onDetermination} />
    </details>
  );
}

function Rule({ title, text, value, onChange }: { title: string; text: string; value: boolean; onChange(v: boolean): void }) {
  return (
    <div className="optional-rule">
      <strong>{title}</strong>
      <span className="muted small">{text}</span>
      <div className="segmented" role="group" aria-label={title}>
        {[false, true].map((v) => (
          <button key={String(v)} type="button" className={value === v ? 'active' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>
            {v ? 'Ligado' : 'Desligado'}
          </button>
        ))}
      </div>
    </div>
  );
}
