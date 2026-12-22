/** Utilidades de grade compartilhadas entre cliente e servidor. */

export interface GridBounds {
  /** Largura do mapa, em células. */
  width: number;
  /** Altura do mapa, em células. */
  height: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Converte uma coordenada em células para pixels. */
export function cellToPixel(cell: number, gridSize: number): number {
  return cell * gridSize;
}

/** Garante que um token de `size` células caiba inteiro dentro do mapa. */
export function clampTokenCell(
  x: number,
  y: number,
  size: number,
  bounds: GridBounds,
): { x: number; y: number } {
  return {
    x: clamp(Math.round(x), 0, Math.max(0, bounds.width - size)),
    y: clamp(Math.round(y), 0, Math.max(0, bounds.height - size)),
  };
}

/**
 * Encaixa uma posição em pixels (canto superior esquerdo do token) na célula
 * mais próxima, mantendo o token inteiro dentro do mapa.
 */
export function snapToGrid(
  px: number,
  py: number,
  gridSize: number,
  size: number,
  bounds: GridBounds,
): { x: number; y: number } {
  return clampTokenCell(px / gridSize, py / gridSize, size, bounds);
}

/** Distância da régua: a diagonal conta como uma casa; cada casa vale 1,5 m. */
export function rulerDistance(from: [number, number], to: [number, number]): { cells: number; meters: number } {
  const cells = Math.max(Math.abs(Math.floor(to[0]) - Math.floor(from[0])), Math.abs(Math.floor(to[1]) - Math.floor(from[1])));
  return { cells, meters: cells * 1.5 };
}

/** Alça de redimensionamento: -1 esquerda/cima, 0 meio do lado, 1 direita/baixo. */
export type ResizeHandle = readonly [-1 | 0 | 1, -1 | 0 | 1];

/**
 * Novo lugar e tamanho de um token puxado por uma alça até o ponto `pointer` (em casas).
 * O lado oposto fica parado; o token continua quadrado, inteiro e dentro do mapa.
 */
export function resizeTokenBox(
  box: { x: number; y: number; size: number },
  [hx, hy]: ResizeHandle,
  pointer: [number, number],
  scene: { width: number; height: number },
  maxSize = 10,
): { x: number; y: number; size: number } {
  const wanted = (h: number, start: number, p: number) => (h === 1 ? p - start : h === -1 ? start + box.size - p : 0);
  const room = (h: number, start: number, total: number) => (h === 1 ? total - start : h === -1 ? start + box.size : total);
  const limit = Math.min(maxSize, room(hx, box.x, scene.width), room(hy, box.y, scene.height));
  const size = Math.max(1, Math.min(limit, Math.round(Math.max(wanted(hx, box.x, pointer[0]), wanted(hy, box.y, pointer[1])))));
  const place = (h: number, start: number, total: number) => {
    if (h === 1) return start;
    if (h === -1) return start + box.size - size;
    return Math.max(0, Math.min(total - size, start + Math.floor((box.size - size) / 2)));
  };
  return { x: place(hx, box.x, scene.width), y: place(hy, box.y, scene.height), size };
}
