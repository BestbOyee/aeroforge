const STORAGE_KEY = 'aeroforge.track01.progress.v1';

export interface TrackProgress {
  /** Mission ids whose lab readiness targets have all been met. */
  labCleared: number[];
  /** Mission ids whose flight scenario has passed. */
  flightPassed: number[];
  /** Quiz ids answered correctly at least once. */
  quizMastery: string[];
}

function emptyProgress(): TrackProgress {
  return { labCleared: [], flightPassed: [], quizMastery: [] };
}

function isMissionId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function loadProgress(): TrackProgress {
  if (typeof window === 'undefined') return emptyProgress();

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProgress();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyProgress();
    const record = parsed as Partial<TrackProgress>;

    return {
      labCleared: Array.isArray(record.labCleared)
        ? record.labCleared.filter(isMissionId).sort((a, b) => a - b)
        : [],
      flightPassed: Array.isArray(record.flightPassed)
        ? record.flightPassed.filter(isMissionId).sort((a, b) => a - b)
        : [],
      quizMastery: Array.isArray(record.quizMastery)
        ? record.quizMastery.filter(
            (id): id is string => typeof id === 'string'
          )
        : [],
    };
  } catch {
    return emptyProgress();
  }
}

function saveProgress(progress: TrackProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Private mode or a full quota: progress simply stays in memory.
  }
}

/** Adds a mission to the cleared set and returns the updated list. */
export function markLabCleared(missionId: number): number[] {
  const progress = loadProgress();
  if (!progress.labCleared.includes(missionId)) {
    progress.labCleared = [...progress.labCleared, missionId].sort(
      (a, b) => a - b
    );
    saveProgress(progress);
  }
  return progress.labCleared;
}
