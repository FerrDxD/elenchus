import { describe, expect, it } from 'vitest';
import type { Circuit, CircuitNode, CircuitWire, ComponentType, Level } from './types';
import { buildCircuitGraph } from './graph';

function level(overrides: Partial<Level> = {}): Level {
  return {
    id: 'test',
    group: 'Test',
    order: 1,
    gridSize: { width: 8, height: 4 },
    availableComponents: ['WIRE', 'AND', 'OR', 'NOT', 'XOR'],
    inputs: [{ id: 'in1', label: 'A', position: { x: 0, y: 0 } }],
    outputs: [{ id: 'out1', label: 'A', position: { x: 2, y: 0 } }],
    testCases: [{ inputValues: { in1: 0 }, expectedOutputs: { out1: 0 } }],
    par: { maxComponents: 1, maxTicks: 1 },
    ...overrides,
  };
}

function node(id: string, type: ComponentType, ioId?: string): CircuitNode {
  return { id, type, position: { x: 0, y: 0 }, ...(ioId ? { ioId } : {}) };
}

function wire(id: string, fromNodeId: string, toNodeId: string): CircuitWire {
  return { id, fromNodeId, toNodeId, path: [] };
}

function circuit(nodes: CircuitNode[], wires: CircuitWire[] = []): Circuit {
  return { nodes, wires };
}

const validNodes = [node('n1', 'INPUT', 'in1'), node('n2', 'WIRE'), node('n3', 'OUTPUT', 'out1')];
const validWires = [wire('w1', 'n1', 'n2'), wire('w2', 'n2', 'n3')];

describe('buildCircuitGraph', () => {
  it('accepts a well-formed circuit and returns a topological order', () => {
    const { graph, issues } = buildCircuitGraph(circuit(validNodes, validWires), level());

    expect(issues).toEqual([]);
    expect(graph).not.toBeNull();
    expect(graph!.order).toEqual(['n1', 'n2', 'n3']);
  });

  it('rejects duplicate node ids', () => {
    const { graph, issues } = buildCircuitGraph(
      circuit([...validNodes, node('n2', 'WIRE')], validWires),
      level(),
    );

    expect(graph).toBeNull();
    expect(issues.map((issue) => issue.code)).toContain('duplicate-node-id');
  });

  it('rejects duplicate wire ids', () => {
    const { issues } = buildCircuitGraph(circuit(validNodes, [...validWires, wire('w1', 'n1', 'n2')]), level());

    expect(issues.map((issue) => issue.code)).toContain('duplicate-wire-id');
  });

  it('rejects a wire pointing at a node that does not exist', () => {
    const { graph, issues } = buildCircuitGraph(
      circuit(validNodes, [...validWires, wire('w3', 'n2', 'ghost')]),
      level(),
    );

    expect(graph).toBeNull();
    expect(issues.map((issue) => issue.code)).toContain('wire-unknown-node');
    expect(issues.find((issue) => issue.code === 'wire-unknown-node')!.wireId).toBe('w3');
  });

  it('rejects a self-loop', () => {
    const { issues } = buildCircuitGraph(circuit(validNodes, [...validWires, wire('w3', 'n2', 'n2')]), level());

    expect(issues.map((issue) => issue.code)).toContain('wire-self-loop');
  });

  it('rejects the same connection drawn twice', () => {
    const { issues } = buildCircuitGraph(
      circuit(validNodes, [...validWires, wire('w3', 'n1', 'n2')]),
      level(),
    );

    expect(issues.map((issue) => issue.code)).toContain('duplicate-connection');
  });

  it('rejects an unknown io id on a fixed node', () => {
    const nodes = [node('n1', 'INPUT', 'in1'), node('n3', 'OUTPUT', 'outX')];
    const { issues } = buildCircuitGraph(circuit(nodes, [wire('w1', 'n1', 'n3')]), level());

    expect(issues.map((issue) => issue.code)).toContain('unknown-io-id');
  });

  it('rejects a fixed node without an io id', () => {
    const nodes = [node('n1', 'INPUT', 'in1'), node('n3', 'OUTPUT')];
    const { issues } = buildCircuitGraph(circuit(nodes, [wire('w1', 'n1', 'n3')]), level());

    expect(issues.map((issue) => issue.code)).toContain('unknown-io-id');
  });

  it('rejects two nodes bound to the same io id', () => {
    const nodes = [
      node('n1', 'INPUT', 'in1'),
      node('n2', 'WIRE'),
      node('n3', 'OUTPUT', 'out1'),
      node('n4', 'OUTPUT', 'out1'),
    ];
    const { issues } = buildCircuitGraph(circuit(nodes, validWires), level());

    expect(issues.map((issue) => issue.code)).toContain('duplicate-io-node');
  });

  it('rejects a circuit that forgot a fixed node declared by the level', () => {
    const { issues } = buildCircuitGraph(circuit([node('n1', 'INPUT', 'in1')], []), level());

    expect(issues.map((issue) => issue.code)).toContain('misplaced-fixed-node');
  });

  it('rejects a component the level does not offer', () => {
    const nodes = [node('n1', 'INPUT', 'in1'), node('n2', 'XOR'), node('n3', 'OUTPUT', 'out1')];
    const wires = [wire('w1', 'n1', 'n2'), wire('w2', 'n2', 'n3')];
    const { issues } = buildCircuitGraph(circuit(nodes, wires), level({ availableComponents: ['WIRE'] }));

    expect(issues.map((issue) => issue.code)).toContain('component-not-available');
  });

  it('rejects a wire feeding an INPUT node', () => {
    const nodes = [node('n1', 'INPUT', 'in1'), node('n2', 'WIRE'), node('n3', 'OUTPUT', 'out1')];
    const wires = [...validWires, wire('w3', 'n2', 'n1')];
    const { issues } = buildCircuitGraph(circuit(nodes, wires), level());

    expect(issues.map((issue) => issue.code)).toContain('input-has-inbound');
  });

  it('rejects an AND gate with a single input', () => {
    const nodes = [
      node('n1', 'INPUT', 'in1'),
      node('n2', 'AND'),
      node('n3', 'OUTPUT', 'out1'),
    ];
    const wires = [wire('w1', 'n1', 'n2'), wire('w2', 'n2', 'n3')];
    const { graph, issues } = buildCircuitGraph(circuit(nodes, wires), level());

    expect(graph).toBeNull();
    expect(issues.map((issue) => issue.code)).toContain('port-count');
  });

  it('rejects NOT with zero inputs', () => {
    const nodes = [node('n1', 'INPUT', 'in1'), node('n2', 'NOT'), node('n3', 'OUTPUT', 'out1')];
    const wires = [wire('w2', 'n2', 'n3')];
    const { issues } = buildCircuitGraph(circuit(nodes, wires), level());

    expect(issues.map((issue) => issue.code)).toContain('port-count');
  });

  it('rejects an OUTPUT with two inputs', () => {
    const nodes = [node('n1', 'INPUT', 'in1'), node('n3', 'OUTPUT', 'out1'), node('n4', 'WIRE')];
    const wires = [
      wire('w1', 'n1', 'n4'),
      wire('w2', 'n4', 'n3'),
      wire('w3', 'n1', 'n3'),
    ];
    const { issues } = buildCircuitGraph(circuit(nodes, wires), level());

    expect(issues.map((issue) => issue.code)).toContain('port-count');
  });

  it('rejects a feedback cycle', () => {
    const nodes = [
      node('n1', 'INPUT', 'in1'),
      node('n2', 'WIRE'),
      node('n4', 'WIRE'),
      node('n3', 'OUTPUT', 'out1'),
    ];
    // n2 -> n4 -> n2 is a two-node loop with one input each, so the only
    // structural defect is the cycle itself.
    const wires = [
      wire('w1', 'n1', 'n3'),
      wire('w2', 'n2', 'n4'),
      wire('w3', 'n4', 'n2'),
    ];
    const { graph, issues } = buildCircuitGraph(circuit(nodes, wires), level());

    expect(graph).toBeNull();
    expect(issues.map((issue) => issue.code)).toContain('cycle');
  });
});
