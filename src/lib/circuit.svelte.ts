import type { Circuit, ComponentType, GridPosition } from '../engine/types';
import {
  createCircuitState,
  reduceCircuit,
  type CircuitAction,
  type CircuitState,
  type NodeSeed,
} from './circuit-state';

const HISTORY_LIMIT = 100;

export function createCircuitStore() {
  let state = $state<CircuitState>(createCircuitState());
  let past = $state<CircuitState[]>([]);
  let future = $state<CircuitState[]>([]);
  let selectedWireId = $state<string | null>(null);

  function syncSelection() {
    if (selectedWireId && !state.wires.some((wire) => wire.id === selectedWireId)) {
      selectedWireId = null;
    }
  }

  function apply(action: CircuitAction) {
    const next = reduceCircuit(state, action);
    if (next === state) return;

    past = [...past, state].slice(-HISTORY_LIMIT);
    future = [];
    state = next;
    syncSelection();
  }

  return {
    get nodes() { return state.nodes; },
    get wires() { return state.wires; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    get selectedWireId() { return selectedWireId; },

    addNode(type: ComponentType, position: GridPosition, ioId?: string) {
      apply({ type: 'add-node', component: type, position, ioId });
    },

    removeNode(id: string) {
      apply({ type: 'remove-node', id });
    },

    addWire(from: string, to: string, path: GridPosition[]) {
      apply({ type: 'add-wire', from, to, path });
    },

    removeWire(id: string) {
      apply({ type: 'remove-wire', id });
    },

    selectWire(id: string | null) {
      selectedWireId = id;
    },

    undo() {
      if (past.length === 0) return;
      const previous = past[past.length - 1];
      past = past.slice(0, -1);
      future = [state, ...future];
      state = previous;
      syncSelection();
    },

    redo() {
      if (future.length === 0) return;
      const next = future[0];
      future = future.slice(1);
      past = [...past, state];
      state = next;
      syncSelection();
    },

    reset(seed: NodeSeed[] = []) {
      apply({ type: 'reset', seed });
    },

    /** Start a new level: replace the board and drop the previous history. */
    load(seed: NodeSeed[] = []) {
      state = reduceCircuit(state, { type: 'reset', seed });
      past = [];
      future = [];
      selectedWireId = null;
    },

    clear() {
      apply({ type: 'reset' });
    },

    getCircuit(): Circuit {
      return { nodes: [...state.nodes], wires: [...state.wires] };
    },
  };
}
