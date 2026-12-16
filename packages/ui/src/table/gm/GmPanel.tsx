import { SYSTEM_LABELS, type Campaign, type GameSystem, type Member, type Scene, type SceneState, type Sheet } from '@ucop/shared';
import { api, errorMessage } from '@client/api';
import { unwrap, type GameSocket } from '@client/socket';
import { ScenesSection } from './ScenesSection';
import { SceneSettings } from './SceneSettings';
import { TokensSection } from './TokensSection';

export interface GmPanelProps {
  socket: GameSocket;
  campaign: Campaign;
  scenes: Scene[];
  activeSceneId: string | null;
  view: SceneState | null;
  members: Member[];
  sheets: Sheet[];
  selectedId: string | null;
  onSelect(id: string | null): void;
  onViewScene(sceneId: string | null): void;
  onSceneSaved(scene: Scene): void;
  onCampaignSaved(campaign: Campaign): void;
  flash(message: string): void;
}

export function GmPanel(props: GmPanelProps) {
  const { socket, campaign, scenes, activeSceneId, view, members, sheets, selectedId, onSelect, onViewScene, flash } = props;
  const campaignId = campaign.id;

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (err) {
      flash(errorMessage(err));
    }
  };

  const activate = (sceneId: string | null) =>
    run(async () => unwrap(await socket.emitWithAck('scene:activate', sceneId)));

  return (
    <div className="panel">
      <ScenesSection {...props} activate={activate} run={run} />

      {view && (
        <>
          <SceneSettings
            key={view.scene.id}
            scene={view.scene}
            campaignId={campaignId}
            isActive={view.scene.id === activeSceneId}
            onSaved={props.onSceneSaved}
            onDeleted={() => onViewScene(scenes.find((s) => s.id !== view.scene.id)?.id ?? null)}
            run={run}
          />
          <TokensSection
            socket={socket}
            campaignId={campaignId}
            view={view}
            members={members}
            sheets={sheets}
            selectedId={selectedId}
            onSelect={onSelect}
            run={run}
          />
        </>
      )}

      <section>
        <h3>Campanha</h3>
        <div className="stack compact">
          <label>
            Sistema das fichas
            <select
              value={campaign.system}
              onChange={(e) =>
                void run(async () =>
                  props.onCampaignSaved(
                    await api<Campaign>(`/api/campaigns/${campaignId}`, { method: 'PATCH', body: { system: e.target.value as GameSystem } }),
                  ),
                )
              }
            >
              {(Object.keys(SYSTEM_LABELS) as GameSystem[]).map((s) => (
                <option key={s} value={s}>
                  {SYSTEM_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          {campaign.system === 'op1' && (
            <label className="check">
              <input
                type="checkbox"
                checked={campaign.determination}
                onChange={(e) =>
                  void run(async () =>
                    props.onCampaignSaved(
                      await api<Campaign>(`/api/campaigns/${campaignId}`, { method: 'PATCH', body: { determination: e.target.checked } }),
                    ),
                  )
                }
              />{' '}
              Regra de Determinação (PD no lugar de PE e SAN)
            </label>
          )}
          <label className="check">
            <input
              type="checkbox"
              checked={campaign.playersMoveOwnOnly}
              onChange={(e) =>
                void run(async () =>
                  props.onCampaignSaved(
                    await api<Campaign>(`/api/campaigns/${campaignId}`, {
                      method: 'PATCH',
                      body: { playersMoveOwnOnly: e.target.checked },
                    }),
                  ),
                )
              }
            />{' '}
            Jogadores só movem os próprios personagens
          </label>
          <p className="muted tiny">
            Desligado, os jogadores podem mover qualquer token visível (inclusive monstros). Tokens ocultos continuam só com o
            mestre.
          </p>
          <p className="muted tiny">Fichas já criadas mantêm o sistema em que foram criadas.</p>
        </div>
      </section>

      <section>
        <h3>Membros</h3>
        <ul className="plain">
          {members.map((m) => (
            <li key={m.userId} className="row">
              <span className="grow">{m.name}</span>
              <span className={`badge ${m.role}`}>{m.role === 'gm' ? 'Mestre' : 'Jogador'}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
