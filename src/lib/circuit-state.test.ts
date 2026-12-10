import { describe, expect, it } from 'vitest';
import {
  createCircuitState,
  reduceCircuit,
  type CircuitAction,
  type CircuitState,
} from './circuit-state';
import type { CircuitNode, ComponentType, GridPosition } from '../engine/types';

const at = (x: number): GridPosition => ({ x, y: 0 });

function apply(state: CircuitState, ...actions: CircuitAction[]): CircuitState {
  return actions.reduce(reduceCircuit, state);
}

function nodeIds(state: CircuitState): string[] {
  return state.nodes.map((node: CircuitNode) => node.id);
}

describe('reduceCircuit', () => {
  it('starts empty', () => {
    expect(createCircuitState()).toEqual({ nodes: [], wires: [], nextNodeId: 1, nextWireId: 1 });
  });

  it('assigns sequential ids to added nodes', () => {
    const state = apply(
      createCircuitState(),
      { type: 'add-node', component: 'AND', position: at(0) },
      { type: 'add-node', component: 'OR', position: at(1) },
    );

    expect(nodeIds(state)).toEqual(['n_1', 'n_2']);
    expect(state.nextNodeId).toBe(3);
    expect(state.nodes[0]).toMatchObject({ type: 'AND', position: at(0) });
  });

  it('binds an io id on a fixed node', () => {
    const state = apply(createCircuitState(), {
      type: 'add-node',
      component: 'INPUT',
      position: at(0),
      ioId: 'in1',
    });

    expect(state.nodes[0]).toMatchObject({ type: 'INPUT', ioId: 'in1' });
  });

  it('does not mutate the previous state', () => {
    const before = createCircuitState();
    const after = reduceCircuit(before, { type: 'add-node', component: 'NOT', position: at(0) });

    expect(before.nodes).toEqual([]);
    expect(after.nodes).toHaveLength(1);
  });

  it('assigns sequential ids to wires', () => {
    const state = apply(
      createCircuitState(),
      { type: 'add-wire', from: 'n_1', to: 'n_2', path: [] },
      { type: 'add-wire', from: 'n_2', to: 'n_3', path: [] },
    );

    expect(state.wires.map((wire) => wire.id)).toEqual(['w_1', 'w_2']);
    expect(state.nextWireId).toBe(3);
  });

  it('removes incident wires when a node is removed', () => {
    const state = apply(
      createCircuitState(),
      { type: 'add-node', component: 'INPUT', position: at(0), ioId: 'in1' },
      { type: 'add-node', component: 'AND', position: at(1) },
      { type: 'add-node', component: 'OUTPUT', position: at(2), ioId: 'out1' },
      { type: 'add-wire', from: 'n_1', to: 'n_2', path: [] },
      { type: 'add-wire', from: 'n_2', to: 'n_3', path: [] },
      { type: 'remove-node', id: 'n_2' },
    );

    expect(nodeIds(state)).toEqual(['n_1', 'n_3']);
    expect(state.wires).toEqual([]);
  });

  it('removes a single wire', () => {
    const state = apply(
      createCircuitState(),
      { type: 'add-wire', from: 'n_1', to: 'n_2', path: [] },
      { type: 'add-wire', from: 'n_2', to: 'n_3', path: [] },
      { type: 'remove-wire', id: 'w_1' },
    );

    expect(state.wires.map((wire) => wire.id)).toEqual(['w_2']);
  });

  it('refuses to remove seeded INPUT/OUTPUT nodes', () => {
    const state = apply(
      createCircuitState(),
      { type: 'add-node', component: 'INPUT', position: at(0), ioId: 'in1' },
      { type: 'add-node', component: 'OUTPUT', position: at(2), ioId: 'out1' },
      { type: 'add-wire', from: 'n_1', to: 'n_2', path: [] },
    );

    expect(reduceCircuit(state, { type: 'remove-node', id: 'n_1' })).toBe(state);
    expect(reduceCircuit(state, { type: 'remove-node', id: 'n_2' })).toBe(state);
  });

  it('returns the same state when nothing matches', () => {
    const state = apply(createCircuitState(), { type: 'add-node', component: 'AND', position: at(0) });

    expect(reduceCircuit(state, { type: 'remove-node', id: 'ghost' })).toBe(state);
    expect(reduceCircuit(state, { type: 'remove-wire', id: 'ghost' })).toBe(state);
  });

  it('resets to seeded fixed nodes with clean counters', () => {
    const seeded = apply(
      createCircuitState(),
      { type: 'add-node', component: 'AND', position: at(0) },
      { type: 'add-wire', from: 'n_1', to: 'n_1', path: [] },
    );

    const reset = reduceCircuit(seeded, {
      type: 'reset',
      seed: [
        { component: 'INPUT' as ComponentType, position: at(0), ioId: 'in1' },
        { component: 'OUTPUT' as ComponentType, position: at(3), ioId: 'out1' },
      ],
    });

    expect(nodeIds(reset)).toEqual(['n_1', 'n_2']);
    expect(reset.wires).toEqual([]);
    expect(reset.nextNodeId).toBe(3);
    expect(reset.nextWireId).toBe(1);
  });

  it('clears everything when reset carries no seed', () => {
    const state = apply(createCircuitState(), { type: 'add-node', component: 'AND', position: at(0) });

    expect(reduceCircuit(state, { type: 'reset' })).toEqual({
      nodes: [],
      wires: [],
      nextNodeId: 1,
      nextWireId: 1,
    });
  });
});
