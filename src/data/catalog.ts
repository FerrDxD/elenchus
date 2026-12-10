import type { ComponentType, Level } from '../engine/types';

export interface CatalogIssue {
  code: string;
  levelId?: string;
  message: string;
}

const KNOWN_COMPONENTS: ReadonlySet<string> = new Set<ComponentType>([
  'INPUT',
  'OUTPUT',
  'WIRE',
  'AND',
  'OR',
  'NOT',
  'XOR',
  'SPLITTER',
]);

/**
 * Verifies the static level catalog against the contract the engine, the
 * unlock chain and the progress store all rely on. Returns every violation it
 * can find instead of throwing, so a failing CI run names all the bad levels.
 */
export function validateLevelCatalog(levels: Level[]): CatalogIssue[] {
  const issues: CatalogIssue[] = [];

  if (levels.length === 0) {
    issues.push({ code: 'empty-catalog', message: 'The level catalog is empty.' });
    return issues;
  }

  const seenLevelIds = new Set<string>();
  const ordersByGroup = new Map<string, Set<number>>();

  for (const level of levels) {
    const report = (code: string, message: string) =>
      issues.push({ code, levelId: level.id, message });

    if (seenLevelIds.has(level.id)) {
      report('duplicate-level-id', `Level id "${level.id}" is used more than once.`);
    }
    seenLevelIds.add(level.id);

    if (!level.group || level.group.trim() === '') {
      report('empty-group', 'Level group must be a non-empty string.');
    }

    if (!Number.isInteger(level.order) || level.order < 1) {
      report('invalid-order', `Order must be a positive integer, got ${level.order}.`);
    } else {
      const orders = ordersByGroup.get(level.group) ?? new Set<number>();
      if (orders.has(level.order)) {
        report('duplicate-order', `Order ${level.order} is used twice in group "${level.group}".`);
      }
      orders.add(level.order);
      ordersByGroup.set(level.group, orders);
    }

    if (level.inputs.length === 0) {
      report('no-inputs', 'A level must declare at least one input.');
    }
    if (level.outputs.length === 0) {
      report('no-outputs', 'A level must declare at least one output.');
    }
    if (level.testCases.length === 0) {
      report('no-test-cases', 'A level must declare at least one test case.');
    }

    const inputIds = new Set<string>();
    for (const input of level.inputs) {
      if (inputIds.has(input.id)) {
        report('duplicate-input-id', `Input id "${input.id}" is declared twice.`);
      }
      inputIds.add(input.id);
      if (!isInsideGrid(input.position, level)) {
        report('input-out-of-bounds', `Input "${input.id}" is placed outside the grid.`);
      }
    }

    const outputIds = new Set<string>();
    for (const output of level.outputs) {
      if (outputIds.has(output.id)) {
        report('duplicate-output-id', `Output id "${output.id}" is declared twice.`);
      }
      if (inputIds.has(output.id)) {
        report('io-id-collision', `Id "${output.id}" is used by both an input and an output.`);
      }
      outputIds.add(output.id);
      if (!isInsideGrid(output.position, level)) {
        report('output-out-of-bounds', `Output "${output.id}" is placed outside the grid.`);
      }
    }

    if (!Number.isInteger(level.gridSize.width) || level.gridSize.width < 1) {
      report('invalid-grid', `Grid width must be a positive integer, got ${level.gridSize.width}.`);
    }
    if (!Number.isInteger(level.gridSize.height) || level.gridSize.height < 1) {
      report('invalid-grid', `Grid height must be a positive integer, got ${level.gridSize.height}.`);
    }

    if (level.availableComponents.length === 0) {
      report('no-components', 'A level must offer at least one component.');
    } else if (!level.availableComponents.includes('WIRE')) {
      report('missing-wire', 'Every level must offer WIRE so inputs can reach outputs.');
    }
    for (const component of level.availableComponents) {
      if (!KNOWN_COMPONENTS.has(component)) {
        report('unknown-component', `Available component "${component}" is not a known type.`);
      }
    }

    if (!Number.isInteger(level.par.maxComponents) || level.par.maxComponents < 0) {
      report('invalid-par', `par.maxComponents must be a non-negative integer, got ${level.par.maxComponents}.`);
    }
    if (!Number.isInteger(level.par.maxTicks) || level.par.maxTicks < 0) {
      report('invalid-par', `par.maxTicks must be a non-negative integer, got ${level.par.maxTicks}.`);
    }

    level.testCases.forEach((testCase, caseIndex) => {
      const caseInputKeys = Object.keys(testCase.inputValues);
      for (const expectedId of caseInputKeys) {
        if (!inputIds.has(expectedId)) {
          report(
            'unknown-test-input',
            `Test case ${caseIndex} references unknown input "${expectedId}".`,
          );
        }
      }
      for (const inputId of inputIds) {
        if (!caseInputKeys.includes(inputId)) {
          report(
            'incomplete-test-input',
            `Test case ${caseIndex} is missing a value for input "${inputId}".`,
          );
        }
      }
      for (const [outputId, value] of Object.entries(testCase.expectedOutputs)) {
        if (!outputIds.has(outputId)) {
          report(
            'unknown-test-output',
            `Test case ${caseIndex} references unknown output "${outputId}".`,
          );
        }
        if (value !== 0 && value !== 1) {
          report(
            'invalid-expected-value',
            `Test case ${caseIndex} expects a non-binary value ${String(value)} for "${outputId}".`,
          );
        }
      }
      for (const outputId of outputIds) {
        if (!(outputId in testCase.expectedOutputs)) {
          report(
            'incomplete-test-output',
            `Test case ${caseIndex} has no expected value for output "${outputId}".`,
          );
        }
      }
    });
  }

  for (const [group, orders] of ordersByGroup) {
    const sorted = [...orders].sort((a, b) => a - b);
    sorted.forEach((order, index) => {
      if (order !== index + 1) {
        issues.push({
          code: 'non-contiguous-order',
          message: `Group "${group}" is missing order ${index + 1}; the unlock chain would break.`,
        });
      }
    });
  }

  return issues;
}

function isInsideGrid(position: { x: number; y: number }, level: Level): boolean {
  return (
    Number.isInteger(position.x) &&
    Number.isInteger(position.y) &&
    position.x >= 0 &&
    position.y >= 0 &&
    position.x < level.gridSize.width &&
    position.y < level.gridSize.height
  );
}
