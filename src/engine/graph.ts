import type { Circuit, CircuitNode, ComponentType, Level } from './types';

export interface PortRange {
  min: number;
  max: number;
}

/**
 * Number of incoming connections each component accepts. `INPUT` is a source
 * and must not be fed; gates have fixed arity so a half-wired gate is a
 * structural error rather than a silent `0`.
 */
export const GATE_ARITY: Record<ComponentType, PortRange> = {
  INPUT: { min: 0, max: 0 },
  OUTPUT: { min: 1, max: 1 },
  WIRE: { min: 1, max: 1 },
  SPLITTER: { min: 1, max: 1 },
  NOT: { min: 1, max: 1 },
  AND: { min: 2, max: 2 },
  OR: { min: 2, max: 2 },
  XOR: { min: 2, max: 2 },
};

export interface GraphIssue {
  code: string;
  message: string;
  nodeId?: string;
  wireId?: string;
}

export interface CircuitGraph {
  /** Node ids in a valid evaluation order (sources first). */
  order: string[];
  /** nodeId -> ids of the nodes feeding it. */
  parents: Map<string, string[]>;
  nodes: Map<string, CircuitNode>;
}

export interface GraphBuildResult {
  graph: CircuitGraph | null;
  issues: GraphIssue[];
}

/**
 * Builds the evaluation graph for a circuit and validates every structural
 * rule the simulator depends on. Any issue makes the graph `null`, so the
 * caller cannot accidentally simulate a malformed circuit.
 */
export function buildCircuitGraph(circuit: Circuit, level: Level): GraphBuildResult {
  const issues: GraphIssue[] = [];

  const nodes = new Map<string, CircuitNode>();
  for (const node of circuit.nodes) {
    if (nodes.has(node.id)) {
      issues.push({
        code: 'duplicate-node-id',
        nodeId: node.id,
        message: `Node id "${node.id}" is used more than once.`,
      });
      continue;
    }
    nodes.set(node.id, node);
  }

  const declaredInputs = new Set(level.inputs.map((input) => input.id));
  const declaredOutputs = new Set(level.outputs.map((output) => output.id));
  const fixedNodesByIoId = new Map<string, CircuitNode>();

  for (const node of nodes.values()) {
    if (!level.availableComponents.includes(node.type) && node.type !== 'INPUT' && node.type !== 'OUTPUT') {
      issues.push({
        code: 'component-not-available',
        nodeId: node.id,
        message: `Component "${node.type}" is not available in this level.`,
      });
    }

    if (node.type === 'INPUT' || node.type === 'OUTPUT') {
      const declared = node.type === 'INPUT' ? declaredInputs : declaredOutputs;
      if (!node.ioId || !declared.has(node.ioId)) {
        issues.push({
          code: 'unknown-io-id',
          nodeId: node.id,
          message: `${node.type} node has io id "${node.ioId ?? ''}" which this level does not declare.`,
        });
        continue;
      }
      if (fixedNodesByIoId.has(node.ioId)) {
        issues.push({
          code: 'duplicate-io-node',
          nodeId: node.id,
          message: `More than one node is bound to "${node.ioId}".`,
        });
        continue;
      }
      fixedNodesByIoId.set(node.ioId, node);
    } else if (node.ioId) {
      issues.push({
        code: 'unknown-io-id',
        nodeId: node.id,
        message: `Gate component "${node.type}" must not carry an io id.`,
      });
    }
  }

  for (const input of level.inputs) {
    if (!fixedNodesByIoId.has(input.id)) {
      issues.push({
        code: 'misplaced-fixed-node',
        message: `Level input "${input.id}" has no INPUT node on the board.`,
      });
    }
  }
  for (const output of level.outputs) {
    if (!fixedNodesByIoId.has(output.id)) {
      issues.push({
        code: 'misplaced-fixed-node',
        message: `Level output "${output.id}" has no OUTPUT node on the board.`,
      });
    }
  }

  const seenWireIds = new Set<string>();
  const seenConnections = new Set<string>();
  const parents = new Map<string, string[]>();
  for (const nodeId of nodes.keys()) {
    parents.set(nodeId, []);
  }

  for (const wire of circuit.wires) {
    if (seenWireIds.has(wire.id)) {
      issues.push({
        code: 'duplicate-wire-id',
        wireId: wire.id,
        message: `Wire id "${wire.id}" is used more than once.`,
      });
      continue;
    }
    seenWireIds.add(wire.id);

    if (!nodes.has(wire.fromNodeId)) {
      issues.push({
        code: 'wire-unknown-node',
        wireId: wire.id,
        message: `Wire "${wire.id}" starts at unknown node "${wire.fromNodeId}".`,
      });
      continue;
    }
    if (!nodes.has(wire.toNodeId)) {
      issues.push({
        code: 'wire-unknown-node',
        wireId: wire.id,
        message: `Wire "${wire.id}" ends at unknown node "${wire.toNodeId}".`,
      });
      continue;
    }
    if (wire.fromNodeId === wire.toNodeId) {
      issues.push({
        code: 'wire-self-loop',
        wireId: wire.id,
        message: `Wire "${wire.id}" connects a node to itself.`,
      });
      continue;
    }

    const connectionKey = `${wire.fromNodeId}->${wire.toNodeId}`;
    if (seenConnections.has(connectionKey)) {
      issues.push({
        code: 'duplicate-connection',
        wireId: wire.id,
        message: `The connection from "${wire.fromNodeId}" to "${wire.toNodeId}" is drawn more than once.`,
      });
      continue;
    }
    seenConnections.add(connectionKey);

    parents.get(wire.toNodeId)!.push(wire.fromNodeId);
  }

  for (const [nodeId, incoming] of parents) {
    const node = nodes.get(nodeId)!;
    if (node.type === 'INPUT') {
      if (incoming.length > 0) {
        issues.push({
          code: 'input-has-inbound',
          nodeId,
          message: `Input "${node.ioId ?? nodeId}" cannot receive a signal.`,
        });
      }
      continue;
    }

    const arity = GATE_ARITY[node.type];
    if (incoming.length < arity.min || incoming.length > arity.max) {
      issues.push({
        code: 'port-count',
        nodeId,
        message: `Component "${node.type}" needs ${describeRange(arity)} input(s) but has ${incoming.length}.`,
      });
    }
  }

  if (issues.length > 0) {
    return { graph: null, issues };
  }

  const order = topologicalOrder(nodes, parents);
  if (!order) {
    return {
      graph: null,
      issues: [
        {
          code: 'cycle',
          message: 'The circuit contains a feedback loop, which this simulator does not support.',
        },
      ],
    };
  }

  return { graph: { order, parents, nodes }, issues: [] };
}

function describeRange(arity: PortRange): string {
  return arity.min === arity.max ? String(arity.min) : `${arity.min}-${arity.max}`;
}

function topologicalOrder(
  nodes: Map<string, CircuitNode>,
  parents: Map<string, string[]>,
): string[] | null {
  const children = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const nodeId of nodes.keys()) {
    children.set(nodeId, []);
    inDegree.set(nodeId, 0);
  }
  for (const [nodeId, incoming] of parents) {
    inDegree.set(nodeId, incoming.length);
    for (const parent of incoming) {
      children.get(parent)!.push(nodeId);
    }
  }

  // Seeding from the node insertion order keeps the result deterministic for
  // equal-shaped circuits regardless of how wires were stored.
  const queue: string[] = [];
  for (const nodeId of nodes.keys()) {
    if (inDegree.get(nodeId) === 0) queue.push(nodeId);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    order.push(current);
    for (const child of children.get(current)!) {
      const remaining = inDegree.get(child)! - 1;
      inDegree.set(child, remaining);
      if (remaining === 0) queue.push(child);
    }
  }

  return order.length === nodes.size ? order : null;
}
