import { describe, expect, it } from 'vitest';
import type { Circuit, CircuitNode, CircuitWire, ComponentType, Level } from './types';
import { CircuitSimulator } from './simulator';

function level(overrides: Partial<Level> = {}): Level {
  return {
    id: 'test',
    group: 'Test',
    order: 1,
    gridSize: { width: 8, height: 4 },
    availableComponents: ['WIRE', 'AND', 'OR', 'NOT', 'XOR'],
    inputs: [
      { id: 'a', label: 'A', position: { x: 0, y: 0 } },
      { id: 'b', label: 'B', position: { x: 0, y: 1 } },
    ],
    outputs: [{ id: 'out', label: 'O', position: { x: 3, y: 0 } }],
    testCases: [],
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

/** a -> gate, b -> gate, gate -> out */
function binaryGate(type: ComponentType): { circuit: Circuit; level: Level } {
  return {
    level: level(),
    circuit: {
      nodes: [
        node('in-a', 'INPUT', 'a'),
        node('in-b', 'INPUT', 'b'),
        node('gate', type),
        node('out-node', 'OUTPUT', 'out'),
      ],
      wires: [
        wire('w1', 'in-a', 'gate'),
        wire('w2', 'in-b', 'gate'),
        wire('w3', 'gate', 'out-node'),
      ],
    },
  };
}

function unaryGate(type: ComponentType): { circuit: Circuit; level: Level } {
  return {
    level: level({
      inputs: [{ id: 'a', label: 'A', position: { x: 0, y: 0 } }],
    }),
    circuit: {
      nodes: [
        node('in-a', 'INPUT', 'a'),
        node('gate', type),
        node('out-node', 'OUTPUT', 'out'),
      ],
      wires: [wire('w1', 'in-a', 'gate'), wire('w2', 'gate', 'out-node')],
    },
  };
}

describe('CircuitSimulator', () => {
  it('evaluates AND', () => {
    const { circuit, level: lvl } = binaryGate('AND');
    const simulator = new CircuitSimulator(circuit, lvl);

    expect(simulator.simulate({ a: 0, b: 0 })!.outputs).toEqual({ out: 0 });
    expect(simulator.simulate({ a: 0, b: 1 })!.outputs).toEqual({ out: 0 });
    expect(simulator.simulate({ a: 1, b: 1 })!.outputs).toEqual({ out: 1 });
  });

  it('evaluates OR', () => {
    const { circuit, level: lvl } = binaryGate('OR');
    const simulator = new CircuitSimulator(circuit, lvl);

    expect(simulator.simulate({ a: 0, b: 0 })!.outputs).toEqual({ out: 0 });
    expect(simulator.simulate({ a: 0, b: 1 })!.outputs).toEqual({ out: 1 });
    expect(simulator.simulate({ a: 1, b: 0 })!.outputs).toEqual({ out: 1 });
  });

  it('evaluates XOR', () => {
    const { circuit, level: lvl } = binaryGate('XOR');
    const simulator = new CircuitSimulator(circuit, lvl);

    expect(simulator.simulate({ a: 1, b: 1 })!.outputs).toEqual({ out: 0 });
    expect(simulator.simulate({ a: 1, b: 0 })!.outputs).toEqual({ out: 1 });
  });

  it('evaluates NOT', () => {
    const { circuit, level: lvl } = unaryGate('NOT');
    const simulator = new CircuitSimulator(circuit, lvl);

    expect(simulator.simulate({ a: 0 })!.outputs).toEqual({ out: 1 });
    expect(simulator.simulate({ a: 1 })!.outputs).toEqual({ out: 0 });
  });

  it('passes a WIRE straight through', () => {
    const { circuit, level: lvl } = unaryGate('WIRE');
    const simulator = new CircuitSimulator(circuit, lvl);

    expect(simulator.simulate({ a: 0 })!.outputs).toEqual({ out: 0 });
    expect(simulator.simulate({ a: 1 })!.outputs).toEqual({ out: 1 });
  });

  it('supports fan-out from one gate to several outputs', () => {
    const lvl = level({
      outputs: [
        { id: 'out', label: 'O', position: { x: 3, y: 0 } },
        { id: 'out2', label: 'P', position: { x: 3, y: 1 } },
      ],
    });
    const circuit: Circuit = {
      nodes: [
        node('in-a', 'INPUT', 'a'),
        node('in-b', 'INPUT', 'b'),
        node('gate', 'AND'),
        node('out-node', 'OUTPUT', 'out'),
        node('out-node-2', 'OUTPUT', 'out2'),
      ],
      wires: [
        wire('w1', 'in-a', 'gate'),
        wire('w2', 'in-b', 'gate'),
        wire('w3', 'gate', 'out-node'),
        wire('w4', 'gate', 'out-node-2'),
      ],
    };

    const simulator = new CircuitSimulator(circuit, lvl);

    expect(simulator.simulate({ a: 1, b: 1 })!.outputs).toEqual({ out: 1, out2: 1 });
    expect(simulator.simulate({ a: 1, b: 0 })!.outputs).toEqual({ out: 0, out2: 0 });
  });

  it('is independent of node and wire array order', () => {
    const { circuit, level: lvl } = binaryGate('AND');
    const shuffled: Circuit = {
      nodes: [...circuit.nodes].reverse(),
      wires: [...circuit.wires].reverse(),
    };

    const forward = new CircuitSimulator(circuit, lvl).simulate({ a: 1, b: 1 });
    const backward = new CircuitSimulator(shuffled, lvl).simulate({ a: 1, b: 1 });

    expect(backward).toEqual(forward);
  });

  it('reports the longest component chain as depth', () => {
    const lvl = level({ inputs: [{ id: 'a', label: 'A', position: { x: 0, y: 0 } }] });
    const circuit: Circuit = {
      nodes: [
        node('in-a', 'INPUT', 'a'),
        node('gate-1', 'WIRE'),
        node('gate-2', 'NOT'),
        node('out-node', 'OUTPUT', 'out'),
      ],
      wires: [wire('w1', 'in-a', 'gate-1'), wire('w2', 'gate-1', 'gate-2'), wire('w3', 'gate-2', 'out-node')],
    };

    expect(new CircuitSimulator(circuit, lvl).simulate({ a: 1 })!.depth).toBe(2);
  });

  it('returns null and exposes issues for a structurally invalid circuit', () => {
    const lvl = level();
    const circuit: Circuit = {
      nodes: [node('in-a', 'INPUT', 'a'), node('out-node', 'OUTPUT', 'out')],
      wires: [wire('w1', 'in-a', 'ghost')],
    };

    const simulator = new CircuitSimulator(circuit, lvl);

    expect(simulator.simulate({ a: 1 })).toBeNull();
    expect(simulator.issues.map((issue) => issue.code)).toContain('wire-unknown-node');
  });
});
