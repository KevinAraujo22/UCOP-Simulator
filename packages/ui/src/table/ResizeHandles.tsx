import type Konva from 'konva';
import { Group, Rect } from 'react-konva';
import { LIMITS, resizeTokenBox, type ResizeHandle, type Token } from '@ucop/shared';

export type TokenBox = Pick<Token, 'x' | 'y' | 'size'>;

const HANDLES: ResizeHandle[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

const cursorFor = ([hx, hy]: ResizeHandle) => (!hx ? 'ns-resize' : !hy ? 'ew-resize' : hx === hy ? 'nwse-resize' : 'nesw-resize');

interface ResizeHandlesProps {
  /** Token como está gravado: as contas partem dele, não da prévia. */
  token: Token;
  /** Caixa desenhada (a prévia, durante o arrasto). */
  box: TokenBox;
  gridSize: number;
  /** Zoom do tabuleiro: as alças têm tamanho fixo na tela. */
  scale: number;
  scene: { width: number; height: number };
  onPreview(box: TokenBox): void;
  onCommit(box: TokenBox): void;
}

/** Caixa com alças nos cantos e lados do token selecionado. */
export function ResizeHandles({ token, box, gridSize, scale, scene, onPreview, onCommit }: ResizeHandlesProps) {
  const size = 8 / scale;
  const position = (b: TokenBox, [hx, hy]: ResizeHandle) => ({
    x: (b.x + ((hx + 1) / 2) * b.size) * gridSize,
    y: (b.y + ((hy + 1) / 2) * b.size) * gridSize,
  });
  const setCursor = (e: Konva.KonvaEventObject<Event>, cursor: string) => {
    const container = e.target.getStage()?.container();
    if (container) container.style.cursor = cursor;
  };

  /** Calcula a caixa pelo ponteiro e devolve a alça ao lugar certo nela. */
  const drag = (e: Konva.KonvaEventObject<DragEvent>, handle: ResizeHandle): TokenBox => {
    e.cancelBubble = true;
    const p = e.target.getStage()!.getRelativePointerPosition();
    const next = p ? resizeTokenBox(token, handle, [p.x / gridSize, p.y / gridSize], scene, LIMITS.tokenSize.max) : box;
    e.target.position(position(next, handle));
    return next;
  };

  return (
    <Group>
      <Rect
        x={box.x * gridSize}
        y={box.y * gridSize}
        width={box.size * gridSize}
        height={box.size * gridSize}
        stroke="#a78bfa"
        strokeWidth={1.5 / scale}
        listening={false}
      />
      {HANDLES.map((handle) => (
        <Rect
          key={handle.join()}
          {...position(box, handle)}
          // Do lado de fora da caixa, para o token pequeno continuar fácil de arrastar.
          offsetX={(size * (1 - handle[0])) / 2}
          offsetY={(size * (1 - handle[1])) / 2}
          width={size}
          height={size}
          fill="#a78bfa"
          stroke="#ffffff"
          strokeWidth={1 / scale}
          hitStrokeWidth={8 / scale}
          draggable
          onMouseEnter={(e) => setCursor(e, cursorFor(handle))}
          onMouseLeave={(e) => setCursor(e, '')}
          onDragMove={(e) => onPreview(drag(e, handle))}
          onDragEnd={(e) => onCommit(drag(e, handle))}
        />
      ))}
    </Group>
  );
}
