import { GATE_ARITY } from '../engine/graph';
import type { Circuit } from '../engine/types';

export type WirePreviewReason = 'ok' | 'self' | 'unknown-node' | 'duplicate' | 'target-full' | 'no-source';

export interface WirePreview {
  ok: boolean;
  reason: WirePreviewReason;
}

/**
 * Mirrors the structural rules `buildCircuitGraph` will enforce, evaluated
 * against the circuit as it stands right now. Used for the live wire preview
 * so the player learns a connection is impossible while drawing it, not at
 * EXECUTE time.
 */
export function previewWire(
  circuit: Circuit,
  fromId: string | null,
  toId: string | null,
): WirePreview {
  if (!fromId) return { ok: false, reason: 'no-source' };

  const from = circuit.nodes.find((node) => node.id === fromId);
  const to = toId ? circuit.nodes.find((node) => node.id === toId) : null;
  if (!from || !to) return { ok: false, reason: 'unknown-node' };
  if (from.id === to.id) return { ok: false, reason: 'self' };

  const duplicate = circuit.wires.some(
    (wire) => wire.fromNodeId === from.id && wire.toNodeId === to.id,
  );
  if (duplicate) return { ok: false, reason: 'duplicate' };

  const inbound = circuit.wires.filter((wire) => wire.toNodeId === to.id).length;
  if (inbound >= GATE_ARITY[to.type].max) return { ok: false, reason: 'target-full' };

  return { ok: true, reason: 'ok' };
}
