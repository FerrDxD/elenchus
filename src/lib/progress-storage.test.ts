import { describe, expect, it } from 'vitest';
import {
  PROGRESS_SCHEMA_VERSION,
  parseProgress,
  serializeProgress,
  type LevelProgress,
} from './progress-storage';

const knownLevels = new Set(['t_wire', 't_and', 'gd_0']);

function parse(raw: unknown) {
  return parseProgress(raw as string | null, knownLevels);
}

describe('parseProgress', () => {
  it('treats a missing payload as empty', () => {
    expect(parse(null)).toEqual({ progress: {}, status: 'empty' });
    expect(parse('')).toEqual({ progress: {}, status: 'empty' });
    expect(parse('   ')).toEqual({ progress: {}, status: 'empty' });
  });

  it('recovers from unparsable JSON without throwing', () => {
    expect(parse('{"version":1,')).toEqual({ progress: {}, status: 'reset' });
    expect(parse('not json at all')).toEqual({ progress: {}, status: 'reset' });
  });

  it('recovers from JSON that is not an object', () => {
    expect(parse('[]').status).toBe('reset');
    expect(parse('null').status).toBe('reset');
    expect(parse('42').status).toBe('reset');
    expect(parse('"progress"').status).toBe('reset');
  });

  it('migrates the legacy unversioned map', () => {
    const legacy = JSON.stringify({
      t_wire: { levelId: 't_wire', completed: true, bestComponents: 0 },
    });

    expect(parse(legacy)).toEqual({
      progress: { t_wire: { levelId: 't_wire', completed: true, bestComponents: 0 } },
      status: 'migrated',
    });
  });

  it('reads the current schema without changes', () => {
    const current = JSON.stringify({
      version: PROGRESS_SCHEMA_VERSION,
      levels: { gd_0: { levelId: 'gd_0', completed: true, bestComponents: 2 } },
    });

    expect(parse(current)).toEqual({
      progress: { gd_0: { levelId: 'gd_0', completed: true, bestComponents: 2 } },
      status: 'ok',
    });
  });

  it('drops entries for levels that no longer exist', () => {
    const payload = JSON.stringify({
      version: PROGRESS_SCHEMA_VERSION,
      levels: {
        t_wire: { levelId: 't_wire', completed: true, bestComponents: 0 },
        removed_level: { levelId: 'removed_level', completed: true, bestComponents: 1 },
      },
    });

    const { progress, status } = parse(payload);

    expect(Object.keys(progress)).toEqual(['t_wire']);
    expect(status).toBe('recovered');
  });

  it('drops entries with the wrong value types', () => {
    const payload = JSON.stringify({
      version: PROGRESS_SCHEMA_VERSION,
      levels: {
        t_wire: { levelId: 't_wire', completed: 'yes', bestComponents: 0 },
        t_and: { levelId: 't_and', completed: true, bestComponents: -3 },
        gd_0: { levelId: 'gd_0', completed: true, bestComponents: Number.POSITIVE_INFINITY },
      },
    });

    expect(parse(payload)).toEqual({ progress: {}, status: 'recovered' });
  });

  it('refuses an unknown future schema version', () => {
    const payload = JSON.stringify({ version: 99, levels: { t_wire: { levelId: 't_wire', completed: true, bestComponents: 0 } } });

    expect(parse(payload)).toEqual({ progress: {}, status: 'reset' });
  });

  it('refuses a versioned payload without a levels map', () => {
    expect(parse(JSON.stringify({ version: PROGRESS_SCHEMA_VERSION })).status).toBe('reset');
    expect(parse(JSON.stringify({ version: PROGRESS_SCHEMA_VERSION, levels: 'x' })).status).toBe('reset');
  });

  it('normalizes a missing levelId to the map key', () => {
    const payload = JSON.stringify({
      version: PROGRESS_SCHEMA_VERSION,
      levels: { t_wire: { completed: true, bestComponents: 0 } },
    });

    const { progress, status } = parse(payload);

    expect(progress.t_wire).toEqual({ levelId: 't_wire', completed: true, bestComponents: 0 });
    expect(status).toBe('ok');
  });
});

describe('serializeProgress', () => {
  it('writes a versioned payload that parses back to the same data', () => {
    const progress: Record<string, LevelProgress> = {
      t_wire: { levelId: 't_wire', completed: true, bestComponents: 0 },
    };

    expect(JSON.parse(serializeProgress(progress))).toEqual({
      version: PROGRESS_SCHEMA_VERSION,
      levels: progress,
    });
    expect(parseProgress(serializeProgress(progress), knownLevels)).toEqual({
      progress,
      status: 'ok',
    });
  });
});
