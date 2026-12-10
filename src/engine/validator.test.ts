import { describe, expect, it } from 'vitest';
import type { Circuit, CircuitNode, CircuitWire, ComponentType, Level } from './types';
import { validateCircuit } from './validator';
import { levels } from '../data/levels';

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
    testCases: [
      { inputValues: { a: 0, b: 0 }, expectedOutputs: { out: 0 } },
      { inputValues: { a: 1, b: 1 }, expectedOutputs: { out: 1 } },
    ],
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

function andCircuit(): Circuit {
  return {
    nodes: [
      node('in-a', 'INPUT', 'a'),
      node('in-b', 'INPUT', 'b'),
      node('gate', 'AND'),
      node('out-node', 'OUTPUT', 'out'),
    ],
    wires: [
      wire('w1', 'in-a', 'gate'),
      wire('w2', 'in-b', 'gate'),
      wire('w3', 'gate', 'out-node'),
    ],
  };
}

describe('validateCircuit', () => {
  it('passes a correct circuit and returns per-case results', () => {
    const result = validateCircuit(andCircuit(), level());

    expect(result.status).toBe('passed');
    expect(result.passed).toBe(true);
    expect(result.invalidReasons).toEqual([]);
    expect(result.failingCase).toBeNull();
    expect(result.testResults).toHaveLength(2);
    expect(result.testResults.every((testCase) => testCase.passed)).toBe(true);
    expect(result.actualOutputs).toEqual({ out: 1 });
  });

  it('reports a dangling wire as invalid instead of ignoring it', () => {
    const circuit = andCircuit();
    circuit.wires.push(wire('ghost', 'gate', 'deleted-node'));

    const result = validateCircuit(circuit, level());

    expect(result.status).toBe('invalid');
    expect(result.passed).toBe(false);
    expect(result.invalidReasons.map((reason) => reason.code)).toContain('wire-unknown-node');
  });

  it('reports a gate with too few inputs as invalid instead of defaulting to 1', () => {
    const circuit: Circuit = {
      nodes: [node('in-a', 'INPUT', 'a'), node('gate', 'NOT'), node('out-node', 'OUTPUT', 'out')],
      wires: [wire('w1', 'gate', 'out-node')],
    };

    const result = validateCircuit(circuit, level());

    expect(result.status).toBe('invalid');
    expect(result.invalidReasons.map((reason) => reason.code)).toContain('port-count');
  });

  it('reports a well-formed but wrong circuit as incorrect with the failing case', () => {
    // OR instead of the AND the truth table asks for.
    const circuit = andCircuit();
    circuit.nodes.find((n) => n.id === 'gate')!.type = 'OR';

    const result = validateCircuit(circuit, level({
      testCases: [
        { inputValues: { a: 0, b: 0 }, expectedOutputs: { out: 0 } },
        { inputValues: { a: 0, b: 1 }, expectedOutputs: { out: 0 } },
        { inputValues: { a: 1, b: 1 }, expectedOutputs: { out: 1 } },
      ],
    }));

    expect(result.status).toBe('incorrect');
    expect(result.passed).toBe(false);
    expect(result.failingCase).not.toBeNull();
    expect(result.failingCase!.index).toBe(1);
    expect(result.failingCase!.expected).toEqual({ out: 0 });
    expect(result.failingCase!.actual).toEqual({ out: 1 });
  });

  it('identifies which test case fails', () => {
    // NOT-of-a fed into the output: case 0 passes by accident, case 1 fails.
    const circuit: Circuit = {
      nodes: [
        node('in-a', 'INPUT', 'a'),
        node('in-b', 'INPUT', 'b'),
        node('gate', 'NOT'),
        node('out-node', 'OUTPUT', 'out'),
      ],
      wires: [wire('w1', 'in-a', 'gate'), wire('w2', 'gate', 'out-node')],
    };

    const result = validateCircuit(circuit, level({
      testCases: [
        { inputValues: { a: 0, b: 0 }, expectedOutputs: { out: 1 } },
        { inputValues: { a: 1, b: 1 }, expectedOutputs: { out: 1 } },
      ],
    }));

    expect(result.status).toBe('incorrect');
    expect(result.failingCase!.index).toBe(1);
    expect(result.testResults[0].passed).toBe(true);
    expect(result.testResults[1].passed).toBe(false);
  });

  it('counts gate components but not inputs, outputs or wires', () => {
    const circuit = andCircuit();
    circuit.nodes.push(node('extra-gate', 'NOT'));
    circuit.wires.push(wire('w4', 'gate', 'extra-gate'));

    const result = validateCircuit(circuit, level());

    // AND + NOT
    expect(result.componentsUsed).toBe(2);
  });

  it('never throws on an empty circuit', () => {
    const result = validateCircuit({ nodes: [], wires: [] }, level());

    expect(result.status).toBe('invalid');
    expect(result.invalidReasons.map((reason) => reason.code)).toContain('misplaced-fixed-node');
    expect(result.testResults).toEqual([]);
  });

  it('never throws on a cyclic circuit', () => {
    const circuit: Circuit = {
      nodes: [
        node('in-a', 'INPUT', 'a'),
        node('in-b', 'INPUT', 'b'),
        node('loop-a', 'WIRE'),
        node('loop-b', 'WIRE'),
        node('out-node', 'OUTPUT', 'out'),
      ],
      wires: [
        wire('w1', 'in-a', 'out-node'),
        wire('w2', 'loop-a', 'loop-b'),
        wire('w3', 'loop-b', 'loop-a'),
      ],
    };

    const result = validateCircuit(circuit, level());

    expect(result.status).toBe('invalid');
    expect(result.invalidReasons.map((reason) => reason.code)).toContain('cycle');
  });

  it('treats an empty board as invalid for every real level', () => {
    for (const realLevel of levels) {
      const result = validateCircuit({ nodes: [], wires: [] }, realLevel);

      expect(result.status).toBe('invalid');
      expect(result.passed).toBe(false);
      expect(result.invalidReasons.length).toBeGreaterThan(0);
    }
  });
});
