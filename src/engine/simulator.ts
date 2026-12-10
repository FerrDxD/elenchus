import type { Circuit, CircuitNode, ComponentType, Level } from './types';
import { buildCircuitGraph, type CircuitGraph, type GraphIssue } from './graph';

export interface SimulationOutcome {
  outputs: Record<string, 0 | 1>;
  /** Longest chain of gate components between an input and an output. */
  depth: number;
}

/**
 * Evaluates a circuit for one input vector. The graph is validated once on
 * construction; `simulate` returns `null` for any structurally invalid board
 * so the caller can never mistake a broken circuit for a passing one.
 */
export class CircuitSimulator {
  readonly graph: CircuitGraph | null;
  readonly issues: GraphIssue[];

  constructor(private circuit: Circuit, private level: Level) {
    const built = buildCircuitGraph(circuit, level);
    this.graph = built.graph;
    this.issues = built.issues;
  }

  simulate(inputValues: Record<string, 0 | 1>): SimulationOutcome | null {
    const graph = this.graph;
    if (!graph) return null;

    const values = new Map<string, 0 | 1>();
    const depths = new Map<string, number>();
    let maxDepth = 0;

    for (const nodeId of graph.order) {
      const node = graph.nodes.get(nodeId)!;
      const parentIds = graph.parents.get(nodeId)!;

      if (node.type === 'INPUT') {
        values.set(nodeId, inputValues[node.ioId!] === 1 ? 1 : 0);
        depths.set(nodeId, 0);
        continue;
      }

      const inputs = parentIds.map((parentId) => values.get(parentId) ?? 0);
      const parentDepth = parentIds.reduce(
        (max, parentId) => Math.max(max, depths.get(parentId) ?? 0),
        0,
      );

      values.set(nodeId, evaluateNode(node, inputs));
      if (node.type === 'OUTPUT') {
        depths.set(nodeId, parentDepth);
        maxDepth = Math.max(maxDepth, parentDepth);
      } else {
        const depth = parentDepth + 1;
        depths.set(nodeId, depth);
        maxDepth = Math.max(maxDepth, depth);
      }
    }

    const outputs: Record<string, 0 | 1> = {};
    for (const node of graph.nodes.values()) {
      if (node.type === 'OUTPUT' && node.ioId) {
        outputs[node.ioId] = values.get(node.id) ?? 0;
      }
    }

    return { outputs, depth: maxDepth };
  }
}

function evaluateNode(node: CircuitNode, inputs: (0 | 1)[]): 0 | 1 {
  switch (node.type) {
    case 'AND':
      return inputs.every((value) => value === 1) ? 1 : 0;
    case 'OR':
      return inputs.some((value) => value === 1) ? 1 : 0;
    case 'XOR':
      return (inputs.reduce<number>((acc, value) => acc ^ value, 0) === 1 ? 1 : 0);
    case 'NOT':
      return inputs[0] === 1 ? 0 : 1;
    case 'WIRE':
    case 'SPLITTER':
    case 'OUTPUT':
      return inputs[0] ?? 0;
    case 'INPUT':
      return 0;
    default:
      return 0;
  }
}

export function isGate(type: ComponentType): boolean {
  return type !== 'INPUT' && type !== 'OUTPUT' && type !== 'WIRE';
}
