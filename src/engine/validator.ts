import type {
  Circuit,
  FailingCase,
  Level,
  SimulationResult,
  TestCaseResult,
  ValidationReason,
} from './types';
import { CircuitSimulator, isGate } from './simulator';

/**
 * Runs the level's truth table against a circuit.
 *
 * Structural defects are reported as `invalid` and take precedence over a
 * truth-table mismatch: a board that is not really wired up must never be
 * graded as a correct solution, even if the missing inputs happen to produce
 * the expected bits.
 */
export function validateCircuit(circuit: Circuit, level: Level): SimulationResult {
  const simulator = new CircuitSimulator(circuit, level);
  const componentsUsed = circuit.nodes.filter((node) => isGate(node.type)).length;

  if (!simulator.graph) {
    return invalidResult(
      simulator.issues.map<ValidationReason>((issue) => ({
        code: issue.code,
        message: issue.message,
        nodeId: issue.nodeId,
        wireId: issue.wireId,
      })),
      componentsUsed,
    );
  }

  if (level.testCases.length === 0) {
    return invalidResult(
      [{ code: 'no-test-cases', message: 'This level has no test cases to validate against.' }],
      componentsUsed,
    );
  }

  const testResults: TestCaseResult[] = [];
  let failingCase: FailingCase | null = null;
  let actualOutputs: Record<string, 0 | 1> = {};
  let depth = 0;

  for (const [index, testCase] of level.testCases.entries()) {
    const outcome = simulator.simulate(testCase.inputValues);
    if (!outcome) {
      // Defensive: the graph was valid above, so this should be unreachable.
      return invalidResult(
        [{ code: 'simulation-failed', message: 'The simulator could not evaluate this circuit.' }],
        componentsUsed,
      );
    }

    const passed = Object.entries(testCase.expectedOutputs).every(
      ([outputId, expected]) => outcome.outputs[outputId] === expected,
    );

    testResults.push({
      index,
      inputValues: testCase.inputValues,
      expected: testCase.expectedOutputs,
      actual: outcome.outputs,
      passed,
    });

    actualOutputs = outcome.outputs;
    depth = Math.max(depth, outcome.depth);

    if (!passed && !failingCase) {
      failingCase = {
        index,
        expected: testCase.expectedOutputs,
        actual: outcome.outputs,
      };
    }
  }

  const status = failingCase ? 'incorrect' : 'passed';

  return {
    status,
    passed: status === 'passed',
    invalidReasons: [],
    failingCase,
    actualOutputs,
    componentsUsed,
    depth,
    testResults,
  };
}

function invalidResult(invalidReasons: ValidationReason[], componentsUsed: number): SimulationResult {
  return {
    status: 'invalid',
    passed: false,
    invalidReasons,
    failingCase: null,
    actualOutputs: {},
    componentsUsed,
    depth: 0,
    testResults: [],
  };
}
