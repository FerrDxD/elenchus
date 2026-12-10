export type ComponentType =
  | 'INPUT'
  | 'OUTPUT'
  | 'WIRE'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'XOR'
  | 'SPLITTER';

export interface GridSize {
  width: number;
  height: number;
}

export interface GridPosition {
  x: number;
  y: number;
}

export interface CircuitNode {
  id: string;
  type: ComponentType;
  position: GridPosition;
  // For inputs/outputs, the ID maps to the spec.
  ioId?: string;
}

export interface CircuitWire {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  path: GridPosition[]; // Visual path for rendering
}

export interface Circuit {
  nodes: CircuitNode[];
  wires: CircuitWire[];
}

export interface TestCase {
  inputValues: Record<string, 0 | 1>;
  expectedOutputs: Record<string, 0 | 1>;
}

export interface Level {
  id: string;
  group: string;
  order: number;
  gridSize: GridSize;
  availableComponents: ComponentType[];
  inputs: { id: string; label: string; position: GridPosition }[];
  outputs: { id: string; label: string; position: GridPosition }[];
  testCases: TestCase[];
  description?: string; // Added for tutorials
  par: {
    maxComponents: number;
    maxTicks: number;
  };
}

export type ValidationStatus = 'passed' | 'incorrect' | 'invalid';

export interface ValidationReason {
  code: string;
  message: string;
  nodeId?: string;
  wireId?: string;
}

export interface TestCaseResult {
  index: number;
  inputValues: Record<string, 0 | 1>;
  expected: Record<string, 0 | 1>;
  actual: Record<string, 0 | 1>;
  passed: boolean;
}

export interface FailingCase {
  index: number;
  expected: Record<string, 0 | 1>;
  actual: Record<string, 0 | 1>;
}

export interface SimulationResult {
  /** `invalid` = structure is wrong, `incorrect` = structure is fine but logic differs, `passed` = all cases match. */
  status: ValidationStatus;
  /** True only when `status === 'passed'`. Kept for simple call sites. */
  passed: boolean;
  invalidReasons: ValidationReason[];
  failingCase: FailingCase | null;
  actualOutputs: Record<string, 0 | 1>;
  /** Gates placed, excluding INPUT, OUTPUT and WIRE. */
  componentsUsed: number;
  /** Longest chain of gate components between an input and an output. */
  depth: number;
  testResults: TestCaseResult[];
}
