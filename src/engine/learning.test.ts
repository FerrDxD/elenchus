import { describe, expect, it } from 'vitest';
import { levels } from '../data/levels';
import type { Level } from '../engine/types';
import {
  buildHints,
  buildLearningPack,
  identifyConcept,
  pickHintCase,
} from './learning';

function level(id: string): Level {
  const found = levels.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing level ${id}`);
  return found;
}

describe('identifyConcept', () => {
  it.each([
    ['t_wire', 'signal'],
    ['t_not', 'not'],
    ['t_and', 'and'],
    ['t_or', 'or'],
    ['t_xor', 'xor'],
    ['t_nand', 'nand'],
    ['t_nor', 'nor'],
    ['t_xnor', 'xnor'],
    // 2-input functions that are not a single named gate
    ['gd_4', 'exclusion'],
    ['gd_5', 'converse-exclusion'],
    ['gd_6', 'converse-implication'],
    ['gd_7', 'implication'],
    // 3-input combination levels
    ['kl_0', 'majority'],
    ['kl_1', 'majority-nand'],
    ['kl_2', 'parity-odd'],
    ['kl_3', 'parity-even'],
    ['kl_4', 'mux'],
    ['kl_5', 'gated-or'],
    ['kl_6', 'gated-not'],
  ])('%s → %s', (id, concept) => {
    expect(identifyConcept(level(id))).toBe(concept);
  });

  it('resolves a concept for all 78 levels', () => {
    expect(levels).toHaveLength(78);
    for (const entry of levels) {
      expect(identifyConcept(entry), entry.id).toBeTruthy();
    }
  });
});

describe('buildLearningPack', () => {
  it('exposes a complete packet for every level', () => {
    for (const entry of levels) {
      const pack = buildLearningPack(entry);
      expect(pack.concept, entry.id).toBeTruthy();
      for (const key of [
        pack.nameKey,
        pack.principleKey,
        pack.misconceptionKey,
        pack.objectiveKey,
        pack.evidenceKey,
        pack.reflectionKey,
      ]) {
        expect(key, entry.id).toMatch(/^learn\./);
      }
    }
  });
});

describe('pickHintCase', () => {
  it('uses the failing case when one is known', () => {
    expect(pickHintCase(level('t_and'), 1)).toMatchObject({ index: 1 });
    expect(pickHintCase(level('kl_0'), 0)).toMatchObject({ index: 0 });
  });

  it('picks a row that must output 1 with the fewest high inputs', () => {
    // AND only fires on 1,1.
    expect(pickHintCase(level('t_and'))).toMatchObject({ index: 3, expected: '1' });
    // OR fires as soon as one input is high.
    expect(pickHintCase(level('t_or'))).toMatchObject({ index: 1, expected: '1' });
    // NOT fires on the low input.
    expect(pickHintCase(level('t_not'))).toMatchObject({ index: 0, expected: '1' });
    // Majority needs two high inputs.
    expect(pickHintCase(level('kl_0'))).toMatchObject({ index: 3, expected: '1' });
  });

  it('describes the case with the level input labels', () => {
    const picked = pickHintCase(level('t_and'));
    expect(picked?.inputs).toBe('A=1, B=1');
  });

  it('falls back to the first case when the expected output is always 0', () => {
    const alwaysZero = {
      ...level('t_and'),
      testCases: level('t_and').testCases.map((testCase) => ({
        inputValues: testCase.inputValues,
        expectedOutputs: { out1: 0 as const },
      })),
    } satisfies Level;

    expect(pickHintCase(alwaysZero)).toMatchObject({ index: 0, expected: '0' });
  });

  it('ignores an out-of-range failing index', () => {
    expect(pickHintCase(level('t_and'), 99)).toMatchObject({ index: 3 });
  });
});

describe('buildHints', () => {
  it('always returns a three-stage ladder', () => {
    for (const entry of levels) {
      const hints = buildHints(entry);
      expect(hints, entry.id).toHaveLength(3);
      for (const hint of hints) {
        expect(hint.key, entry.id).toMatch(/^learn\./);
      }
    }
  });

  it('mentions the case and expected value in the second stage', () => {
    const hints = buildHints(level('t_and'));
    expect(hints[1].key).toBe('learn.hint.case');
    expect(hints[1].params.inputs).toBe('A=1, B=1');
    expect(hints[1].params.expected).toBe('1');
  });

  it('reports the par budget and available gates in the third stage', () => {
    const hints = buildHints(level('t_and'));
    expect(hints[2].params.gates).toBe(level('t_and').par.maxComponents);
    expect(hints[2].params.depth).toBe(level('t_and').par.maxTicks);
    expect(String(hints[2].params.components)).toContain('AND');
  });

  it('uses a wire-specific structural hint when the level needs no gates', () => {
    expect(buildHints(level('t_wire'))[2].key).toBe('learn.hint.structure.wire');
  });

  it('uses the provided failing case for the second stage', () => {
    const hints = buildHints(level('t_or'), 0);
    expect(hints[1].params.inputs).toBe('A=0, B=0');
    expect(hints[1].params.expected).toBe('0');
  });
});
