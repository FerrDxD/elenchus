import { describe, expect, it } from 'vitest';
import type { Circuit } from '../engine/types';
import { previewWire } from './wire-preview';
import { signalPath } from './signal-path';

function circuit(): Circuit {
  return {
    nodes: [
      { id: 'n_1', type: 'INPUT', position: { x: 0, y: 0 }, ioId: 'in1' },
      { id: 'n_2', type: 'INPUT', position: { x: 0, y: 1 }, ioId: 'in2' },
      { id: 'n_3', type: 'AND', position: { x: 3, y: 0 } },
      { id: 'n_4', type: 'NOT', position: { x: 5, y: 0 } },
      { id: 'n_5', type: 'OUTPUT', position: { x: 8, y: 0 }, ioId: 'out1' },
      { id: 'n_6', type: 'OR', position: { x: 3, y: 3 } },
    ],
    wires: [
      { id: 'w_1', fromNodeId: 'n_1', toNodeId: 'n_3', path: [] },
      { id: 'w_2', fromNodeId: 'n_2', toNodeId: 'n_3', path: [] },
      { id: 'w_3', fromNodeId: 'n_3', toNodeId: 'n_4', path: [] },
      { id: 'w_4', fromNodeId: 'n_4', toNodeId: 'n_5', path: [] },
      { id: 'w_5', fromNodeId: 'n_1', toNodeId: 'n_6', path: [] },
    ],
  };
}

describe('previewWire', () => {
  const base = circuit();

  it('accepts a connection the gate can still take', () => {
    // OR n_6 has no inputs yet; NOT n_4 would be full (already fed by n_3).
    expect(previewWire(base, 'n_2', 'n_6')).toEqual({ ok: true, reason: 'ok' });
  });

  it('rejects feeding a full gate', () => {
    // AND n_3 already has both inputs wired.
    expect(previewWire(base, 'n_6', 'n_3')).toEqual({ ok: false, reason: 'target-full' });
  });

  it('rejects wiring into an INPUT', () => {
    expect(previewWire(base, 'n_3', 'n_1')).toEqual({ ok: false, reason: 'target-full' });
  });

  it('rejects a self connection', () => {
    expect(previewWire(base, 'n_3', 'n_3')).toEqual({ ok: false, reason: 'self' });
  });

  it('rejects a duplicate connection', () => {
    expect(previewWire(base, 'n_1', 'n_3')).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('rejects unknown endpoints', () => {
    expect(previewWire(base, 'ghost', 'n_4')).toEqual({ ok: false, reason: 'unknown-node' });
    expect(previewWire(base, 'n_3', 'ghost')).toEqual({ ok: false, reason: 'unknown-node' });
  });

  it('reports no-source when nothing is being drawn from', () => {
    expect(previewWire(base, null, 'n_4')).toEqual({ ok: false, reason: 'no-source' });
  });
});

describe('signalPath', () => {
  it('collects every ancestor of the outputs, and only those', () => {
    const path = signalPath(circuit());

    expect([...path.nodeIds].sort()).toEqual(['n_1', 'n_2', 'n_3', 'n_4', 'n_5']);
    expect([...path.wireIds].sort()).toEqual(['w_1', 'w_2', 'w_3', 'w_4']);
  });

  it('excludes branches that never reach an output', () => {
    const path = signalPath(circuit());
    expect(path.nodeIds.has('n_6')).toBe(false);
    expect(path.wireIds.has('w_5')).toBe(false);
  });

  it('is empty when there is no output node', () => {
    const c = circuit();
    c.nodes = c.nodes.filter((node) => node.type !== 'OUTPUT');
    const path = signalPath(c);
    expect(path.nodeIds.size).toBe(0);
    expect(path.wireIds.size).toBe(0);
  });
});
