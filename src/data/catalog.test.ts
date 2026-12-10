import { describe, expect, it } from 'vitest';
import { levels } from './levels';
import { validateLevelCatalog } from './catalog';

describe('level catalog', () => {
  it('has no contract violations', () => {
    expect(validateLevelCatalog(levels)).toEqual([]);
  });

  it('contains 78 levels split 8 / 50 / 20 across the three groups', () => {
    const countByGroup = levels.reduce<Record<string, number>>((acc, level) => {
      acc[level.group] = (acc[level.group] ?? 0) + 1;
      return acc;
    }, {});

    expect(levels).toHaveLength(78);
    expect(countByGroup).toEqual({
      Tutorial: 8,
      'Gerbang Dasar': 50,
      'Kombinasi Logika': 20,
    });
  });
});
