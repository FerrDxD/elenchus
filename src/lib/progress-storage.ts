export const PROGRESS_SCHEMA_VERSION = 1;
export const PROGRESS_STORAGE_KEY = 'elenchus_progress';

export interface LevelProgress {
  levelId: string;
  completed: boolean;
  bestComponents: number;
}

/**
 * How the stored payload was interpreted:
 * - `empty`    nothing was stored yet
 * - `ok`       current schema, read as-is
 * - `migrated` legacy unversioned map, upgraded on the next write
 * - `recovered` current payload with some invalid entries dropped
 * - `reset`    payload was unusable and has been discarded
 */
export type LoadStatus = 'empty' | 'ok' | 'migrated' | 'recovered' | 'reset';

export interface ParsedProgress {
  progress: Record<string, LevelProgress>;
  status: LoadStatus;
}

interface VersionedPayload {
  version: number;
  levels: unknown;
}

/**
 * Defensive reader for `<localStorage>` progress. Never throws: any payload it
 * cannot understand degrades to an empty progress map that the store can then
 * repair or reset explicitly.
 */
export function parseProgress(raw: string | null, validLevelIds: ReadonlySet<string>): ParsedProgress {
  if (raw === null || raw.trim() === '') {
    return { progress: {}, status: 'empty' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { progress: {}, status: 'reset' };
  }

  if (!isPlainObject(parsed)) {
    return { progress: {}, status: 'reset' };
  }

  if ('version' in parsed) {
    const payload = parsed as unknown as VersionedPayload;
    if (payload.version !== PROGRESS_SCHEMA_VERSION) {
      // A newer schema may mean fields we would silently misread; refuse it.
      return { progress: {}, status: 'reset' };
    }
    if (!isPlainObject(payload.levels)) {
      return { progress: {}, status: 'reset' };
    }
    return readEntries(payload.levels, validLevelIds, 'ok');
  }

  // Legacy payload: the root object was the id -> entry map.
  return readEntries(parsed, validLevelIds, 'migrated');
}

export function serializeProgress(progress: Record<string, LevelProgress>): string {
  return JSON.stringify({ version: PROGRESS_SCHEMA_VERSION, levels: progress });
}

function readEntries(
  source: Record<string, unknown>,
  validLevelIds: ReadonlySet<string>,
  cleanStatus: Exclude<LoadStatus, 'empty' | 'reset' | 'recovered'>,
): ParsedProgress {
  const progress: Record<string, LevelProgress> = {};
  let dropped = false;

  for (const [key, value] of Object.entries(source)) {
    const entry = normalizeEntry(key, value, validLevelIds);
    if (entry) {
      progress[key] = entry;
    } else {
      dropped = true;
    }
  }

  return { progress, status: dropped ? 'recovered' : cleanStatus };
}

function normalizeEntry(
  key: string,
  value: unknown,
  validLevelIds: ReadonlySet<string>,
): LevelProgress | null {
  if (!validLevelIds.has(key) || !isPlainObject(value)) {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  if (typeof candidate.completed !== 'boolean') {
    return null;
  }

  const bestComponents = candidate.bestComponents;
  if (
    typeof bestComponents !== 'number' ||
    !Number.isFinite(bestComponents) ||
    bestComponents < 0
  ) {
    return null;
  }

  return {
    levelId: key,
    completed: candidate.completed,
    bestComponents: Math.floor(bestComponents),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
