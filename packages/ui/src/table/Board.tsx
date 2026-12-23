import type Konva from 'konva';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KonvaImage, Layer, Rect, Shape, Stage, Text } from 'react-konva';
import { clamp, findThreat, snapToGrid, tokenSizeFor, type MapPoint, type Scene, type Token } from '@ucop/shared';
import type { GameSocket } from '@client/socket';
import { ResizeHandles, type TokenBox } from './ResizeHandles';
import { SignalLayer, type SignalHandle } from './SignalLayer';
import { Toolbar, type Tool } from './Toolbar';
import { useImage } from './useImage';

interface BoardProps {
  /** Para apontar, laser e régua. */
  socket: GameSocket;
  userName: string;
  scene: Scene;
  tokens: Token[];
  userId: string;
  isGm: boolean;
  selectedId: string | null;
  onSelect(tokenId: string | null): void;
  /** Chamado ao soltar um token já encaixado na grade (em células). */
  onMove(token: Token, x: number, y: number): void;
  /** Mestre: token puxado pelas alças (lugar e tamanho novos, em células). */
  onResize?(token: Token, box: TokenBox): void;
  /** Duplo clique num token com ficha vinculada. */
  onOpenSheet?(sheetId: string): void;
  /** Jogadores só movem os próprios tokens (toggle do mestre). */
  playersMoveOwnOnly?: boolean;
  /** Ficha arrastada da lista e solta no mapa (célula de destino). */
  onDropSheet?(sheetId: string, x: number, y: number): void;
  /** Ameaça arrastada do bestiário e solta no mapa. */
  onDropThreat?(threatId: string, x: number, y: number): void;
}

/** Tipo usado no drag-and-drop de fichas da barra lateral para o mapa. */
export const SHEET_DRAG_TYPE = 'application/x-ucop-sheet';
export const THREAT_DRAG_TYPE = 'application/x-ucop-threat';

interface View {
  x: number;
  y: number;
  scale: number;
}

const MIN_SCALE = 0.1;
const MAX_SCALE = 5;
const ZOOM_STEP = 1.1;

function fitView(scene: Scene, width: number, height: number): View {
  const mapW = scene.width * scene.gridSize;
  const mapH = scene.height * scene.gridSize;
  const scale = clamp(Math.min(width / mapW, height / mapH) * 0.92, MIN_SCALE, MAX_SCALE);
  return { scale, x: (width - mapW * scale) / 2, y: (height - mapH * scale) / 2 };
}

export function canMoveToken(token: Token, userId: string, isGm: boolean, ownOnly = true): boolean {
  if (isGm) return true;
  if (token.hidden) return false;
  return token.ownerId === userId || !ownOnly;
}

export function Board({
  socket,
  userName,
  scene,
  tokens,
  userId,
  isGm,
  selectedId,
  onSelect,
  onMove,
  onResize,
  onOpenSheet,
  playersMoveOwnOnly = true,
  onDropSheet,
  onDropThreat,
}: BoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dropping, setDropping] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 1 });
  const background = useImage(scene.backgroundUrl);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Enquadra o mapa ao trocar de cena (ou quando o tamanho do contêiner é conhecido).
  const fittedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!size.width || !size.height || fittedFor.current === scene.id) return;
    fittedFor.current = scene.id;
    setView(fitView(scene, size.width, size.height));
  }, [scene, size]);

  const recenter = useCallback(() => setView(fitView(scene, size.width, size.height)), [scene, size]);

  // Zoom pela roda do mouse, mantendo fixo o ponto sob o cursor.
  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!stage || !pointer) return;
    setView((v) => {
      const scale = clamp(e.evt.deltaY > 0 ? v.scale / ZOOM_STEP : v.scale * ZOOM_STEP, MIN_SCALE, MAX_SCALE);
      const worldX = (pointer.x - v.x) / v.scale;
      const worldY = (pointer.y - v.y) / v.scale;
      return { scale, x: pointer.x - worldX * scale, y: pointer.y - worldY * scale };
    });
  };

  const [tool, setTool] = useState<Tool>('move');
  const altHeld = useAltKey();
  /** Fora de "mover" (ou com Alt), o mapa não arrasta e os tokens não pegam o clique. */
  const moving = tool === 'move' && !altHeld;
  const signals = useRef<SignalHandle>(null);
  /** Arrasto em andamento do laser ou da régua. */
  const gesture = useRef<{ kind: 'laser' } | { kind: 'ruler'; from: MapPoint } | null>(null);

  const mapPoint = (stage: Konva.Stage | null): MapPoint | null => {
    const p = stage?.getRelativePointerPosition();
    return p ? [p.x / scene.gridSize, p.y / scene.gridSize] : null;
  };
  const cellCenter = ([x, y]: MapPoint): MapPoint => [Math.floor(x) + 0.5, Math.floor(y) + 0.5];

  const onPointerDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const point = mapPoint(e.target.getStage());
    if (!point || e.evt.button > 0) return;
    if (e.evt.altKey || tool === 'point') {
      gesture.current = { kind: 'laser' };
      signals.current?.signal('point', [point]);
      signals.current?.signal('laser', [point], true);
    } else if (tool === 'ruler') {
      gesture.current = { kind: 'ruler', from: cellCenter(point) };
    }
  };
  const onPointerMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const current = gesture.current;
    const point = current && mapPoint(e.target.getStage());
    if (!current || !point) return;
    if (current.kind === 'laser') signals.current?.signal('laser', [point]);
    else signals.current?.signal('ruler', [current.from, cellCenter(point)]);
  };
  // Soltar fora do mapa também encerra.
  useEffect(() => {
    const end = () => {
      if (gesture.current?.kind === 'ruler') signals.current?.signal('clear', []);
      gesture.current = null;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, []);

  /** Prévia do redimensionamento em andamento. */
  const [resizing, setResizing] = useState<(TokenBox & { id: string }) | null>(null);
  /** Token sendo arrastado: as alças somem até ele assentar. */
  const [dragging, setDragging] = useState<string | null>(null);
  const selected = isGm && moving && onResize ? tokens.find((t) => t.id === selectedId && t.id !== dragging) : undefined;

  const gs = scene.gridSize;
  const mapW = scene.width * gs;
  const mapH = scene.height * gs;

  return (
    <div
      className={`board ${dropping ? 'drop-target' : ''} ${moving ? '' : 'signaling'}`}
      ref={containerRef}
      onDragOver={(e) => {
        const types = e.dataTransfer.types;
        if (!(onDropSheet && types.includes(SHEET_DRAG_TYPE)) && !(onDropThreat && types.includes(THREAT_DRAG_TYPE))) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => {
        setDropping(false);
        const sheetId = e.dataTransfer.getData(SHEET_DRAG_TYPE);
        const threat = findThreat(e.dataTransfer.getData(THREAT_DRAG_TYPE));
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect || (!sheetId && !threat)) return;
        e.preventDefault();
        // Converte o ponto da tela para coordenadas do mapa e centraliza o token no cursor.
        const tokenSize = threat ? tokenSizeFor(threat.size) : 1;
        const px = (e.clientX - rect.left - view.x) / view.scale - (gs * tokenSize) / 2;
        const py = (e.clientY - rect.top - view.y) / view.scale - (gs * tokenSize) / 2;
        const cell = snapToGrid(px, py, gs, tokenSize, scene);
        if (threat) onDropThreat?.(threat.id, cell.x, cell.y);
        else onDropSheet?.(sheetId, cell.x, cell.y);
      }}
    >
      {size.width > 0 && (
        <Stage
          width={size.width}
          height={size.height}
          x={view.x}
          y={view.y}
          scaleX={view.scale}
          scaleY={view.scale}
          draggable={moving}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onWheel={onWheel}
          onDragEnd={(e) => {
            const stage = e.target.getStage();
            if (e.target === stage) setView((v) => ({ ...v, x: stage.x(), y: stage.y() }));
          }}
          onMouseDown={(e) => {
            if (!moving) return;
            if (e.target === e.target.getStage() || e.target.name() === 'map') onSelect(null);
          }}
        >
          <Layer listening={false}>
            <Rect name="map" width={mapW} height={mapH} fill="#1c1a24" shadowColor="black" shadowBlur={24} shadowOpacity={0.6} />
            {background && <KonvaImage image={background} width={mapW} height={mapH} />}
            <Shape
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={1}
              strokeScaleEnabled={false}
              sceneFunc={(ctx, shape) => {
                ctx.beginPath();
                for (let i = 0; i <= scene.width; i++) {
                  ctx.moveTo(i * gs, 0);
                  ctx.lineTo(i * gs, mapH);
                }
                for (let j = 0; j <= scene.height; j++) {
                  ctx.moveTo(0, j * gs);
                  ctx.lineTo(mapW, j * gs);
                }
                ctx.strokeShape(shape);
              }}
            />
          </Layer>
          <Layer listening={moving}>
            {tokens.map((token) => (
              <TokenNode
                key={token.id}
                token={resizing?.id === token.id ? { ...token, ...resizing } : token}
                gridSize={gs}
                onDragging={(active) => setDragging(active ? token.id : null)}
                draggable={canMoveToken(token, userId, isGm, playersMoveOwnOnly)}
                own={!isGm && token.ownerId === userId}
                selected={token.id === selectedId}
                onSelect={() => onSelect(token.id)}
                onOpen={token.sheetId && onOpenSheet ? () => onOpenSheet(token.sheetId!) : undefined}
                onDrop={(px, py) => {
                  const pos = snapToGrid(px, py, gs, token.size, scene);
                  onMove(token, pos.x, pos.y);
                  return pos;
                }}
              />
            ))}
          </Layer>
          {selected && (
            <Layer>
              <ResizeHandles
                key={selected.id}
                token={selected}
                box={resizing?.id === selected.id ? resizing : selected}
                gridSize={gs}
                scale={view.scale}
                scene={scene}
                onPreview={(box) => setResizing({ ...box, id: selected.id })}
                onCommit={(box) => {
                  setResizing(null);
                  onResize!(selected, box);
                }}
              />
            </Layer>
          )}
          <SignalLayer
            ref={signals}
            socket={socket}
            sceneId={scene.id}
            gridSize={gs}
            scale={view.scale}
            userId={userId}
            userName={userName}
          />
        </Stage>
      )}
      <Toolbar tool={tool} onTool={setTool} />
      <div className="board-controls">
        <button onClick={() => setView((v) => ({ ...v, scale: clamp(v.scale * ZOOM_STEP, MIN_SCALE, MAX_SCALE) }))} title="Aproximar">
          +
        </button>
        <button onClick={() => setView((v) => ({ ...v, scale: clamp(v.scale / ZOOM_STEP, MIN_SCALE, MAX_SCALE) }))} title="Afastar">
          −
        </button>
        <button onClick={recenter} title="Enquadrar mapa">
          ⤢
        </button>
        <span className="muted small">{Math.round(view.scale * 100)}%</span>
      </div>
    </div>
  );
}

function useAltKey(): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const change = (e: KeyboardEvent) => {
      if (e.key !== 'Alt') return;
      // No Windows, soltar o Alt levaria o foco ao menu do navegador.
      e.preventDefault();
      setHeld(e.type === 'keydown');
    };
    const release = () => setHeld(false);
    window.addEventListener('keydown', change);
    window.addEventListener('keyup', change);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', change);
      window.removeEventListener('keyup', change);
      window.removeEventListener('blur', release);
    };
  }, []);
  return held;
}

interface TokenNodeProps {
  token: Token;
  gridSize: number;
  draggable: boolean;
  own: boolean;
  selected: boolean;
  onSelect(): void;
  onOpen?: () => void;
  onDragging(active: boolean): void;
  /** Recebe a posição solta em pixels e devolve a célula encaixada. */
  onDrop(px: number, py: number): { x: number; y: number };
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2)).toUpperCase();
}

function TokenNode({ token, gridSize, draggable, own, selected, onSelect, onOpen, onDrop, onDragging }: TokenNodeProps) {
  const image = useImage(token.imageUrl);
  const px = token.size * gridSize;
  const r = px / 2 - Math.max(2, gridSize * 0.05);
  const stroke = selected ? '#ffffff' : own ? '#facc15' : 'rgba(0,0,0,0.7)';

  const setCursor = (e: Konva.KonvaEventObject<MouseEvent>, cursor: string) => {
    const container = e.target.getStage()?.container();
    if (container) container.style.cursor = cursor;
  };

  return (
    <Group
      x={token.x * gridSize}
      y={token.y * gridSize}
      draggable={draggable}
      opacity={token.hidden ? 0.5 : 1}
      onMouseDown={(e) => {
        e.cancelBubble = true;
        onSelect();
      }}
      onTap={onSelect}
      onDblClick={onOpen}
      onDblTap={onOpen}
      onMouseEnter={(e) => setCursor(e, draggable ? 'grab' : 'pointer')}
      onMouseLeave={(e) => setCursor(e, '')}
      onDragStart={(e) => {
        e.target.moveToTop();
        setCursor(e, 'grabbing');
        onDragging(true);
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        const node = e.target;
        const cell = onDrop(node.x(), node.y());
        // Encaixa imediatamente (mesmo se a célula não mudou e o React não re-renderizar).
        node.position({ x: cell.x * gridSize, y: cell.y * gridSize });
        setCursor(e, 'grab');
        onDragging(false);
      }}
    >
      <Circle
        x={px / 2}
        y={px / 2}
        radius={r}
        fill={token.color}
        stroke={stroke}
        strokeWidth={Math.max(2, gridSize * 0.05)}
        dash={token.hidden ? [8, 6] : undefined}
        shadowColor="black"
        shadowBlur={8}
        shadowOpacity={0.5}
      />
      {image ? (
        <Group
          clipFunc={(ctx) => {
            ctx.arc(px / 2, px / 2, r - 1, 0, Math.PI * 2, false);
          }}
        >
          <KonvaImage image={image} width={px} height={px} />
        </Group>
      ) : (
        <Text
          text={initials(token.name)}
          width={px}
          height={px}
          align="center"
          verticalAlign="middle"
          fontSize={Math.max(10, px * 0.32)}
          fontStyle="bold"
          fill="#ffffff"
          shadowColor="black"
          shadowBlur={4}
          listening={false}
        />
      )}
      <Text
        text={token.hidden ? `${token.name} (oculto)` : token.name}
        x={-px / 2}
        y={px + 2}
        width={px * 2}
        align="center"
        fontSize={Math.max(11, gridSize * 0.2)}
        fill="#f4f4f5"
        shadowColor="black"
        shadowBlur={4}
        shadowOpacity={1}
        listening={false}
      />
    </Group>
  );
}
