import type { Circuit } from '../engine/types';

export interface SignalPath {
  nodeIds: Set<string>;
  wireIds: Set<string>;
}

/**
 * Everything that can influence an output: the OUTPUT nodes plus every node
 * reachable by walking wires backwards from them. In a combinational circuit
 * each ancestor contributes, so the whole reachable set is the signal path —
 * branches that never reach an output are decoration and stay unhighlighted.
 */
export function signalPath(circuit: Circuit): SignalPath {
  const nodeIds = new Set<string>();
  const wireIds = new Set<string>();
  const queue = circuit.nodes.filter((node) => node.type === 'OUTPUT').map((node) => node.id);

  while (queue.length > 0) {
    const id = queue.pop() as string;
    if (nodeIds.has(id)) continue;
    nodeIds.add(id);
    for (const wire of circuit.wires) {
      if (wire.toNodeId === id) {
        wireIds.add(wire.id);
        queue.push(wire.fromNodeId);
      }
    }
  }

  return { nodeIds, wireIds };
}
