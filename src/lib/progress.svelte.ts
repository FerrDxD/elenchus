import { levelIndex } from '../data/level-index';
import {
  PROGRESS_STORAGE_KEY,
  parseProgress,
  serializeProgress,
  type LevelProgress,
  type LoadStatus,
} from './progress-storage';

const knownLevelIds = new Set(levelIndex.map((level) => level.id));

function defaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    // Access can throw when storage is disabled (private mode, policy).
    return null;
  }
}

export function createProgressStore(storage: Storage | null = defaultStorage()) {
  let progress = $state<Record<string, LevelProgress>>({});
  let loadStatus = $state<LoadStatus>('empty');

  if (storage) {
    const parsed = parseProgress(storage.getItem(PROGRESS_STORAGE_KEY), knownLevelIds);
    progress = parsed.progress;
    loadStatus = parsed.status;

    // Rewrite a migrated or partially recovered payload so the next load is
    // clean. A reset payload is only rewritten on the next intentional write,
    // so a corrupt read never destroys data the user might still want.
    if (parsed.status === 'migrated' || parsed.status === 'recovered') {
      // Use the freshly parsed value, not the reactive copy: reading a $state
      // variable at init time is exactly what Svelte's
      // `state_referenced_locally` warning is about.
      persist(parsed.progress);
    }
  }

  function persist(value: Record<string, LevelProgress>) {
    if (!storage) return;
    try {
      storage.setItem(PROGRESS_STORAGE_KEY, serializeProgress(value));
    } catch {
      // Quota or policy failures must not break gameplay.
    }
  }

  return {
    get progress() { return progress; },
    get loadStatus() { return loadStatus; },
    completeLevel(levelId: string, componentsUsed: number) {
      if (!knownLevelIds.has(levelId)) return;
      const best = Number.isFinite(componentsUsed) ? Math.max(0, Math.floor(componentsUsed)) : 0;
      const current = progress[levelId];
      if (!current) {
        progress = {
          ...progress,
          [levelId]: { levelId, completed: true, bestComponents: best },
        };
      } else {
        progress = {
          ...progress,
          [levelId]: {
            ...current,
            completed: true,
            bestComponents: Math.min(current.bestComponents, best),
          },
        };
      }
      persist(progress);
    },
    isCompleted(levelId: string) {
      return progress[levelId]?.completed ?? false;
    },
    resetProgress() {
      progress = {};
      loadStatus = 'empty';
      if (storage) {
        try {
          storage.removeItem(PROGRESS_STORAGE_KEY);
        } catch {
          // Ignore storage failures on reset; in-memory state is already clean.
        }
      }
    },
    acknowledgeLoadStatus() {
      loadStatus = 'empty';
    },
  };
}

export const progressStore = createProgressStore();
