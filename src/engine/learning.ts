import type { Level } from './types';

/**
 * The learning layer is derived from the level itself, not hand-authored 78
 * times. A level's truth table identifies the function it asks for; the concept
 * table then supplies the principle, the common misconception and the hint
 * ladder. That keeps the content honest: change a level's test cases and its
 * learning packet changes with it.
 */
export type ConceptId =
  | 'signal'
  | 'not'
  | 'and'
  | 'or'
  | 'xor'
  | 'nand'
  | 'nor'
  | 'xnor'
  | 'exclusion'
  | 'converse-exclusion'
  | 'implication'
  | 'converse-implication'
  | 'majority'
  | 'majority-nand'
  | 'parity-odd'
  | 'parity-even'
  | 'mux'
  | 'gated-or'
  | 'gated-not'
  | 'custom';

/**
 * Expected outputs joined in test-case order. The catalog lists rows in binary
 * counting order (00, 01, 10, 11 / 000 … 111), so the string is a canonical
 * signature for the function.
 */
export function truthSignature(level: Level): string {
  return level.testCases.map((testCase) => Object.values(testCase.expectedOutputs)[0]).join('');
}

const CONCEPT_BY_SIGNATURE: Readonly<Record<string, ConceptId>> = {
  // 1 input
  '01': 'signal',
  '10': 'not',
  // 2 inputs
  '0001': 'and',
  '0111': 'or',
  '0110': 'xor',
  '1110': 'nand',
  '1000': 'nor',
  '1001': 'xnor',
  '0010': 'exclusion',
  '0100': 'converse-exclusion',
  '1011': 'converse-implication',
  '1101': 'implication',
  // 3 inputs
  '00010111': 'majority',
  '11101000': 'majority-nand',
  '01101001': 'parity-odd',
  '10010110': 'parity-even',
  '01010011': 'mux',
  '00010101': 'gated-or',
  '10101011': 'gated-not',
};

export function identifyConcept(level: Level): ConceptId {
  return CONCEPT_BY_SIGNATURE[truthSignature(level)] ?? 'custom';
}

export interface LearningPack {
  concept: ConceptId;
  /** i18n key for the concept's short name, e.g. `learn.concept.and.name`. */
  nameKey: string;
  principleKey: string;
  misconceptionKey: string;
  objectiveKey: string;
  evidenceKey: string;
  reflectionKey: string;
}

export function buildLearningPack(level: Level): LearningPack {
  const concept = identifyConcept(level);
  return {
    concept,
    nameKey: `learn.concept.${concept}.name`,
    principleKey: `learn.concept.${concept}.principle`,
    misconceptionKey: `learn.concept.${concept}.misconception`,
    objectiveKey: level.par.maxComponents === 0 ? 'learn.objective.signal' : 'learn.objective.gate',
    evidenceKey: 'learn.evidence',
    reflectionKey: 'learn.reflection',
  };
}

export interface Hint {
  key: string;
  params: Record<string, string | number>;
}

export interface HintCase {
  index: number;
  /** e.g. `A=0, B=1` using the level's own labels. */
  inputs: string;
  expected: string;
}

/**
 * Chooses the case a hint should point at. When the validator already found a
 * failing case, that one is the most useful. Otherwise pick the row that must
 * output 1 with the fewest high inputs — the boundary row that separates the
 * target function from "any input high" shortcuts.
 */
export function pickHintCase(level: Level, failingIndex?: number | null): HintCase | null {
  if (level.testCases.length === 0) return null;

  const index =
    failingIndex !== undefined &&
    failingIndex !== null &&
    failingIndex >= 0 &&
    failingIndex < level.testCases.length
      ? failingIndex
      : chooseBoundaryCase(level);

  const testCase = level.testCases[index];
  const inputs = level.inputs
    .map((input) => `${input.label}=${testCase.inputValues[input.id] ?? 0}`)
    .join(', ');
  const expected = String(Object.values(testCase.expectedOutputs)[0] ?? 0);

  return { index, inputs, expected };
}

function chooseBoundaryCase(level: Level): number {
  let bestIndex = 0;
  let fewestHighInputs = Number.POSITIVE_INFINITY;

  level.testCases.forEach((testCase, index) => {
    const expected = Object.values(testCase.expectedOutputs)[0];
    const highInputs = Object.values(testCase.inputValues).filter((value) => value === 1).length;
    if (expected === 1 && highInputs < fewestHighInputs) {
      fewestHighInputs = highInputs;
      bestIndex = index;
    }
  });

  return bestIndex;
}

export function buildHints(level: Level, failingIndex?: number | null): Hint[] {
  const concept = identifyConcept(level);
  const picked = pickHintCase(level, failingIndex);
  const gateNames = level.availableComponents.filter(
    (component) => component !== 'INPUT' && component !== 'OUTPUT' && component !== 'WIRE',
  );

  return [
    // 1. principle
    { key: `learn.concept.${concept}.principle`, params: {} },
    // 2. a case to trace
    {
      key: 'learn.hint.case',
      params: picked ? { inputs: picked.inputs, expected: picked.expected } : {},
    },
    // 3. structural guidance within the level's par budget
    level.par.maxComponents <= 0
      ? { key: 'learn.hint.structure.wire', params: {} }
      : {
          key: 'learn.hint.structure',
          params: {
            gates: level.par.maxComponents,
            depth: level.par.maxTicks,
            components: gateNames.length > 0 ? gateNames.join(' + ') : '—',
          },
        },
  ];
}
