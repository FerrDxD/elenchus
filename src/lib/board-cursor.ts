import type { CircuitNode, GridPosition, GridSize } from '../engine/types';

/**
 * Pure helpers for the keyboard board cursor (M5). The cursor lets a player
 * place, connect and delete without a pointer: arrow keys move it, Enter
 * activates the cell under it. Keeping the maths here keeps `Grid.svelte`
 * about rendering and makes the movement rules unit-testable.
 */

export function clampCursor(position: GridPosition, size: GridSize): GridPosition {
  return {
    x: Math.min(Math.max(0, position.x), Math.max(0, size.width - 1)),
    y: Math.min(Math.max(0, position.y), Math.max(0, size.height - 1)),
  };
}

export function moveCursor(
  position: GridPosition,
  dx: number,
  dy: number,
  size: GridSize,
): GridPosition {
  return clampCursor({ x: position.x + dx, y: position.y + dy }, size);
}

/**
 * Maps a client point into board-cell coordinates (not clamped: callers that
 * need bounds use `clampCursor` or a range check). Used to resolve where a
 * released touch/pointer landed, which for SVG children is not simply the
 * event target.
 */
export function cellAtPoint(
  clientX: number,
  clientY: number,
  rectLeft: number,
  rectTop: number,
  cellSize: number,
): GridPosition {
  return {
    x: Math.floor((clientX - rectLeft) / cellSize),
    y: Math.floor((clientY - rectTop) / cellSize),
  };
}

export function nodeAt(nodes: readonly CircuitNode[], position: GridPosition): CircuitNode | null {
  return nodes.find((node) => node.position.x === position.x && node.position.y === position.y) ?? null;
}

/**
 * INPUT and OUTPUT nodes come from the level seed, never from the palette, so
 * every one of them is a fixed node the player must not delete. Deleting one
 * used to be silently possible and only surfaced later as an `invalid` result.
 */
export function isFixedNode(node: CircuitNode | null | undefined): boolean {
  return node?.type === 'INPUT' || node?.type === 'OUTPUT';
}
