import { useState } from 'react';
import { formatBreakdown, op1CritDamage, op1ItemFinal, op1SkillBreakdown, parseCritical, op1TestExpression, type Op1Attack, type Op1Attr, type Op1SheetData, type RollRecord, type Sheet } from '@ucop/shared';
import { useGame } from '@client/game';
import { newId } from '../common';
import { Op1DerivedT } from './shared';

/** Tudo o que um ataque precisa para rolar: arma ligada, bônus com as parcelas e crítico. */
export function op1AttackInfo(a: Op1Attack, data: Op1SheetData, derived: Op1DerivedT) {
  const attr: Op1Attr = a.skill === 'luta' ? 'for' : 'agi';
  // Ataque ligado a uma arma do inventário: dano, crítico e bônus vêm da arma (com modificações).
  const weapon = a.itemId ? data.inventory.items.find((i) => i.id === a.itemId) : undefined;
  const ws = weapon ? op1ItemFinal(weapon) : null;
  const damage = ws?.damage || a.damage;
  const critical = ws?.critical || a.critical;
  const bonus = derived.skillBonus[a.skill] + a.attackBonus + (ws?.attackBonus ?? 0);
  const skillName = a.skill === 'luta' ? 'Luta' : 'Pontaria';
  const breakdown = formatBreakdown([
    ...op1SkillBreakdown(data, derived, a.skill),
    ...(ws?.attackBonus ? [{ label: `${weapon!.name} (modificações)`, value: ws.attackBonus }] : []),
    ...(a.attackBonus ? [{ label: 'Bônus do ataque', value: a.attackBonus }] : []),
  ]);
  const { margin, multiplier } = parseCritical(critical);
  const critDamage = ws ? op1CritDamage(ws.damageParts, multiplier) : op1CritDamage(damage, multiplier);
  const testLabel = `${skillName} (${attr === 'for' ? 'FOR' : 'AGI'})`;
  return { attr, weapon, ws, damage, critical, bonus, skillName, breakdown, margin, multiplier, critDamage, testLabel };
}

/** Rola teste e dano juntos; se o d20 natural cair na margem, o dano já sai multiplicado. */
export function useAttackRoller(sheet: Sheet, data: Op1SheetData) {
  const { rollExpr } = useGame();
  const [result, setResult] = useState<AttackResult | null>(null);
  const roll = async (a: Op1Attack, info: ReturnType<typeof op1AttackInfo>) => {
    const { attr, bonus, breakdown, margin, multiplier, critDamage, damage, testLabel } = info;
    const atk = await rollExpr(
      op1TestExpression(data.attributes[attr], bonus),
      `${sheet.name} · ${a.name} (ataque${breakdown ? `: ${breakdown}` : ''})`.slice(0, 240),
    );
    if (!atk) return;
    const nat = naturalD20(atk);
    const crit = nat !== null && nat >= margin && !!critDamage;
    const dmgExpr = crit ? critDamage : damage;
    const dmg = dmgExpr ? await rollExpr(dmgExpr, `${sheet.name} · ${a.name} (${crit ? `dano CRÍTICO ×${multiplier}` : 'dano'})`) : null;
    setResult({ id: newId(), name: a.name || 'Ataque', testLabel, breakdown, atk, dmg, crit, multiplier, natural: nat });
  };
  return { result, setResult, roll };
}

interface AttackResult {
  id: string;
  name: string;
  testLabel: string;
  breakdown: string;
  atk: RollRecord;
  dmg: RollRecord | null;
  crit: boolean;
  multiplier: number;
  natural: number | null;
}

/** Descreve uma rolagem: "[4d20: 12, ~6~, ~3~] + 10". */
function describeRoll(rec: RollRecord | null): string {
  if (!rec || rec.detail.type !== 'expr') return '';
  return rec.detail.terms
    .map((t, i) => {
      const sign = t.sign < 0 ? '- ' : i > 0 ? '+ ' : '';
      if (t.kind === 'const') return `${sign}${t.value}`;
      const vals = t.rolls.map((v, j) => (t.kept[j] ? String(v) : `(${v})`)).join(', ');
      return `${sign}[${t.count}d${t.sides}: ${vals}]`;
    })
    .join(' ');
}

const rollTotal = (rec: RollRecord | null) => (rec && rec.detail.type === 'expr' ? rec.detail.total : null);

/** Cartão flutuante com o total do ataque e do dano (toque ou passe o mouse para ver a conta). */
export function AttackResultCard({ result, onClose }: { result: AttackResult; onClose(): void }) {
  const [open, setOpen] = useState(false);
  const atkText = `${result.testLabel} = ${describeRoll(result.atk)}${result.breakdown ? `  (${result.breakdown})` : ''}`;
  const dmgText = result.dmg ? `Dano${result.crit ? ` crítico ×${result.multiplier}` : ''} = ${describeRoll(result.dmg)}` : 'Sem dano';
  return (
    <div className={`attack-card${result.crit ? ' is-crit' : ''}`} role="status">
      <div className="attack-card-head">
        <strong>{result.name}</strong>
        <button type="button" className="small" onClick={onClose} aria-label="Fechar">
          ✕
        </button>
      </div>
      <button type="button" className="attack-card-body" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="attack-card-cell" title={atkText}>
          <span className="attack-card-num">{rollTotal(result.atk)}</span>
          <span className="attack-card-cap">Ataque{result.natural !== null ? ` · d20 ${result.natural}` : ''}</span>
        </span>
        <span className="attack-card-sep" />
        <span className="attack-card-cell" title={dmgText}>
          <span className="attack-card-num">{rollTotal(result.dmg) ?? '—'}</span>
          <span className="attack-card-cap">{result.crit ? `Dano crítico ×${result.multiplier}` : 'Dano'}</span>
        </span>
      </button>
      {open ? (
        <div className="attack-card-detail mono">
          <div>{atkText}</div>
          <div>{dmgText}</div>
        </div>
      ) : (
        <div className="attack-card-hint">Toque para ver os dados</div>
      )}
    </div>
  );
}

/** Valor natural do d20 que ficou no teste (ignora os descartados de "3d20kh1"). */
function naturalD20(rec: RollRecord | null): number | null {
  if (!rec || rec.detail.type !== 'expr') return null;
  const term = rec.detail.terms.find((t) => t.kind === 'dice' && t.sides === 20);
  if (!term || term.kind !== 'dice') return null;
  const i = term.kept.findIndex(Boolean);
  return i === -1 ? null : term.rolls[i];
}
