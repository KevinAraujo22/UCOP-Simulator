import { useState } from 'react';
import { op1Derive, type Op1Attack, type Op1SheetData, type Sheet } from '@ucop/shared';
import { useGame } from '@client/game';
import { Area, Collapsible, DieButton, newId, Num, Txt } from '../common';
import { SetFn, RemoveButton } from './shared';
import { useAttackRoller, op1AttackInfo, AttackResultCard } from './attacks';

export function CombatTab({
  sheet,
  data,
  set,
  derived,
}: {
  sheet: Sheet;
  data: Op1SheetData;
  set: SetFn;
  derived: ReturnType<typeof op1Derive>;
}) {
  const { rollExpr } = useGame();
  const [expr, setExpr] = useState('');
  const { result, setResult, roll: rollAttackOf } = useAttackRoller(sheet, data);
  const update = (id: string, patch: Partial<Op1Attack>) =>
    set('attacks', data.attacks.map((a) => (a.id === id ? { ...a, ...patch } : a)));

  return (
    <div className="stack">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (expr.trim()) void rollExpr(expr.trim(), `${sheet.name} · rolagem`);
        }}
      >
        <input className="grow txt mono" value={expr} onChange={(e) => setExpr(e.target.value)} placeholder="Rolar dados (ex.: 2d6+3)" />
        <DieButton title="Rolar" onClick={() => expr.trim() && void rollExpr(expr.trim(), `${sheet.name} · rolagem`)} />
      </form>
      <div className="row end">
        <button
          type="button"
          className="outline"
          onClick={() =>
            set('attacks', [
              ...data.attacks,
              { id: newId(), name: 'Novo ataque', skill: 'luta', attackBonus: 0, damage: '1d6', critical: '20/x2', range: '', damageType: '', notes: '', itemId: '' },
            ])
          }
        >
          Novo Ataque
        </button>
      </div>
      {data.attacks.length === 0 && <p className="empty-state">Você ainda não possui ataques</p>}
      {data.attacks.map((a) => {
        const info = op1AttackInfo(a, data, derived);
        const { weapon, ws, damage, critical, bonus, skillName, breakdown, margin, multiplier, critDamage } = info;
        const rollAttack = () => rollAttackOf(a, info);
        return (
          <div key={a.id} className="attack-entry">
          <Collapsible
            title={a.name || 'Ataque'}
            subtitle={
              <>
                <span className="accent">Teste:</span> {skillName} ({bonus >= 0 ? '+' : ''}
                {bonus}) <span className="accent">Dano:</span> {damage || '—'} <span className="accent">Crítico:</span>{' '}
                {critical || '—'}
              </>
            }
            extra={
              <div className="row">
                <button type="button" className="small primary" onClick={() => void rollAttack()} title="Rola o teste de ataque e o dano">
                  Atacar
                </button>
              </div>
            }
          >
            <div className="attack-math">
              <div>
                <span className="muted">Teste:</span> {skillName} {bonus >= 0 ? '+' : ''}
                {bonus}
                {breakdown ? <span className="muted"> = {breakdown}</span> : null}
              </div>
              <div>
                <span className="muted">Crítico:</span> tirando {margin < 20 ? `${margin} a 20` : '20'} no d20, o dano vira{' '}
                <strong className="mono">{critDamage || '—'}</strong>
                <span className="muted"> (só os dados da arma multiplicam ×{multiplier})</span>
              </div>
            </div>
            <div className="edit-grid">
              <label>
                Nome
                <Txt value={a.name} onChange={(v) => update(a.id, { name: v })} maxLength={120} />
              </label>
              <label>
                Perícia
                <select value={a.skill} onChange={(e) => update(a.id, { skill: e.target.value as Op1Attack['skill'] })}>
                  <option value="luta">Luta</option>
                  <option value="pontaria">Pontaria</option>
                </select>
              </label>
              <label>
                Bônus no teste
                <Num value={a.attackBonus} min={-50} max={50} onChange={(v) => update(a.id, { attackBonus: v })} />
              </label>
              {ws ? (
                <p className="span2 muted small linked-weapon">
                  Dano <strong>{ws.damage || '—'}</strong>, crítico <strong>{ws.critical || '—'}</strong>
                  {ws.attackBonus ? `, +${ws.attackBonus} no ataque` : ''} — vem de <strong>{weapon!.name}</strong> no inventário, com as
                  modificações.{' '}
                  <button type="button" className="link" onClick={() => update(a.id, { itemId: '', damage, critical })}>
                    Desvincular
                  </button>
                </p>
              ) : (
                <>
                  <label>
                    Dano
                    <Txt value={a.damage} onChange={(v) => update(a.id, { damage: v })} placeholder="2d6+4" maxLength={60} />
                  </label>
                  <label>
                    Crítico
                    <Txt value={a.critical} onChange={(v) => update(a.id, { critical: v })} placeholder="19/x2" maxLength={20} />
                  </label>
                </>
              )}
              <label>
                Alcance
                <Txt value={a.range} onChange={(v) => update(a.id, { range: v })} maxLength={40} />
              </label>
              <label>
                Tipo de dano
                <Txt value={a.damageType} onChange={(v) => update(a.id, { damageType: v })} maxLength={40} />
              </label>
            </div>
            <Area value={a.notes} onChange={(v) => update(a.id, { notes: v })} placeholder="Observações" rows={2} />
            <RemoveButton onClick={() => set('attacks', data.attacks.filter((x) => x.id !== a.id))} />
          </Collapsible>
          </div>
        );
      })}
      {result && <AttackResultCard key={result.id} result={result} onClose={() => setResult(null)} />}
    </div>
  );
}
