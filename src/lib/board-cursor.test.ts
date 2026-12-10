import { describe, expect, it } from 'vitest';
import type { CircuitNode, GridPosition } from '../engine/types';
import { cellAtPoint, clampCursor, isFixedNode, moveCursor, nodeAt } from './board-cursor';

const SIZE = { width: 10, height: 6 };

function nodeAtPos(x: number, y: number, type: CircuitNode['type'] = 'AND'): CircuitNode {
  return { id: `n_${x}_${y}`, type, position: { x, y } };
}

describe('moveCursor', () => {
  it('moves by the requested delta', () => {
    expect(moveCursor({ x: 3, y: 2 }, 1, 0, SIZE)).toEqual({ x: 4, y: 2 });
    expect(moveCursor({ x: 3, y: 2 }, 0, -1, SIZE)).toEqual({ x: 3, y: 1 });
  });

  it('clamps at every edge', () => {
    expect(moveCursor({ x: 0, y: 0 }, -1, -1, SIZE)).toEqual({ x: 0, y: 0 });
    expect(moveCursor({ x: 9, y: 5 }, 1, 1, SIZE)).toEqual({ x: 9, y: 5 });
  });
});

describe('clampCursor', () => {
  it('pulls out-of-range positions back inside', () => {
    expect(clampCursor({ x: -3, y: 99 }, SIZE)).toEqual({ x: 0, y: 5 });
  });
});

describe('nodeAt', () => {
  const nodes = [nodeAtPos(1, 2, 'INPUT'), nodeAtPos(4, 3)];

  it('finds the node occupying a cell', () => {
    expect(nodeAt(nodes, { x: 4, y: 3 })?.type).toBe('AND');
    expect(nodeAt(nodes, { x: 1, y: 2 })?.type).toBe('INPUT');
  });

  it('returns null for an empty cell', () => {
    expect(nodeAt(nodes, { x: 0, y: 0 })).toBeNull();
  });
});

describe('isFixedNode', () => {
  it('treats level INPUT/OUTPUT nodes as fixed', () => {
    expect(isFixedNode(nodeAtPos(0, 0, 'INPUT'))).toBe(true);
    expect(isFixedNode(nodeAtPos(0, 0, 'OUTPUT'))).toBe(true);
  });

  it('treats player-placed gates and wires as removable', () => {
    expect(isFixedNode(nodeAtPos(0, 0, 'AND'))).toBe(false);
    expect(isFixedNode(nodeAtPos(0, 0, 'WIRE'))).toBe(false);
    expect(isFixedNode(nodeAtPos(0, 0, 'SPLITTER'))).toBe(false);
  });

  it('handles no node', () => {
    expect(isFixedNode(null)).toBe(false);
    expect(isFixedNode(undefined)).toBe(false);
  });
});

describe('cellAtPoint', () => {
  it('maps client coordinates into a board cell', () => {
    expect(cellAtPoint(605 + 95, 292 + 95, 605, 292, 60)).toEqual({ x: 1, y: 1 });
    expect(cellAtPoint(605 + 30, 292 + 30, 605, 292, 60)).toEqual({ x: 0, y: 0 });
  });

  it('returns an out-of-range cell for points outside the board', () => {
    expect(cellAtPoint(605 - 30, 292 + 30, 605, 292, 60)).toEqual({ x: -1, y: 0 });
    expect(cellAtPoint(605 + 30, 292 + 600, 605, 292, 60)).toEqual({ x: 0, y: 10 });
  });
});

export type { GridPosition };
