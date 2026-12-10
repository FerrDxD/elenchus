import type { ComponentType, CircuitNode, CircuitWire, GridPosition } from '../engine/types';

export interface CircuitState {
  nodes: CircuitNode[];
  wires: CircuitWire[];
  nextNodeId: number;
  nextWireId: number;
}

export interface NodeSeed {
  component: ComponentType;
  position: GridPosition;
  ioId?: string;
}

export type CircuitAction =
  | { type: 'add-node'; component: ComponentType; position: GridPosition; ioId?: string }
  | { type: 'remove-node'; id: string }
  | { type: 'add-wire'; from: string; to: string; path: GridPosition[] }
  | { type: 'remove-wire'; id: string }
  | { type: 'reset'; seed?: NodeSeed[] };

export function createCircuitState(): CircuitState {
  return { nodes: [], wires: [], nextNodeId: 1, nextWireId: 1 };
}

/**
 * Pure reducer for the editable board. Every action returns a new state (or
 * the same object for a no-op), which is what makes undo/redo a matter of
 * keeping past snapshots.
 */
export function reduceCircuit(state: CircuitState, action: CircuitAction): CircuitState {
  switch (action.type) {
    case 'add-node': {
      const node: CircuitNode = {
        id: `n_${state.nextNodeId}`,
        type: action.component,
        position: action.position,
        ...(action.ioId ? { ioId: action.ioId } : {}),
      };
      return {
        ...state,
        nodes: [...state.nodes, node],
        nextNodeId: state.nextNodeId + 1,
      };
    }

    case 'remove-node': {
      const target = state.nodes.find((node) => node.id === action.id);
      // Seeded INPUT/OUTPUT nodes are part of the level definition. Removing
      // one only produced a confusing `invalid` at EXECUTE time, so the board
      // refuses and the UI explains why (M5 / V-03).
      if (!target || target.type === 'INPUT' || target.type === 'OUTPUT') {
        return state;
      }
      return {
        ...state,
        nodes: state.nodes.filter((node) => node.id !== action.id),
        wires: state.wires.filter(
          (wire) => wire.fromNodeId !== action.id && wire.toNodeId !== action.id,
        ),
      };
    }

    case 'add-wire': {
      const wire: CircuitWire = {
        id: `w_${state.nextWireId}`,
        fromNodeId: action.from,
        toNodeId: action.to,
        path: action.path,
      };
      return {
        ...state,
        wires: [...state.wires, wire],
        nextWireId: state.nextWireId + 1,
      };
    }

    case 'remove-wire': {
      if (!state.wires.some((wire) => wire.id === action.id)) {
        return state;
      }
      return { ...state, wires: state.wires.filter((wire) => wire.id !== action.id) };
    }

    case 'reset': {
      const seed = action.seed ?? [];
      const nodes: CircuitNode[] = seed.map((entry, index) => ({
        id: `n_${index + 1}`,
        type: entry.component,
        position: entry.position,
        ...(entry.ioId ? { ioId: entry.ioId } : {}),
      }));
      return {
        nodes,
        wires: [],
        nextNodeId: nodes.length + 1,
        nextWireId: 1,
      };
    }

    default:
      return state;
  }
}
