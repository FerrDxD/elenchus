import { describe, expect, it } from 'vitest';
import { levels } from './levels';
import { levelIndex } from './level-index';

describe('levelIndex', () => {
  it('mirrors id/group/order of the full level definitions in order', () => {
    expect(levelIndex).toEqual(
      levels.map((l) => ({ id: l.id, group: l.group, order: l.order })),
    );
  });
});
