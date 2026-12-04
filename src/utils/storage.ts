import { PREPOS_MESSAGES, STORAGE_KEYS } from '../constants/prepos.ts';
import type {
  CareerPlanState,
  PersistedUiState,
  StorageLike,
  StudentProfile,
} from '../types/prepos.ts';
import {
  createBlankProfile,
  createDefaultUiState,
  normalizeCareerState,
  normalizeStudentProfile,
  normalizeUiState,
} from './normalizers.ts';

export const CAREER_STATE_KEY = STORAGE_KEYS.careerState;
export const DRAFT_PROFILE_KEY = STORAGE_KEYS.draftProfile;
export const UI_STATE_KEY = STORAGE_KEYS.uiState;

export {
  createBlankProfile,
  createDefaultUiState,
  normalizeCareerState,
  normalizeStudentProfile,
  normalizeUiState,
};

/** Result of restoring PrepOS workspace state from browser storage. */
export interface RestoredWorkspace {
  careerState: CareerPlanState | null;
  draftProfile: StudentProfile;
  uiState: PersistedUiState;
  hasCorruptedData: boolean;
  corruptedMessage: string | null;
}

function getBrowserStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function parseJsonEntry(
  storage: StorageLike,
  key: string
): { found: boolean; parsed?: unknown; parseFailed: boolean } {
  const raw = storage.getItem(key);
  if (!raw || raw.trim().length === 0) {
    return { found: false, parseFailed: false };
  }
  try {
    return { found: true, parsed: JSON.parse(raw) as unknown, parseFailed: false };
  } catch {
    return { found: true, parseFailed: true };
  }
}

/**
 * Restores saved career state, draft profile, and UI tab state from localStorage,
 * flagging corrupted JSON or incompatible structures without throwing.
 */
export function restoreWorkspaceFromStorage(storageArg?: StorageLike): RestoredWorkspace {
  const storage = getBrowserStorage(storageArg);
  const blank = createBlankProfile();
  const defaultUi = createDefaultUiState(1);

  if (!storage) {
    return {
      careerState: null,
      draftProfile: blank,
      uiState: defaultUi,
      hasCorruptedData: false,
      corruptedMessage: null,
    };
  }

  let hasCorruptedData = false;
  let careerState: CareerPlanState | null = null;
  let draftProfile: StudentProfile | null = null;

  try {
    const careerEntry = parseJsonEntry(storage, CAREER_STATE_KEY);
    if (careerEntry.parseFailed) {
      hasCorruptedData = true;
    } else if (careerEntry.found) {
      const normalized = normalizeCareerState(careerEntry.parsed);
      if (normalized) {
        careerState = normalized;
      } else {
        hasCorruptedData = true;
      }
    }
  } catch {
    hasCorruptedData = true;
  }

  try {
    const draftEntry = parseJsonEntry(storage, DRAFT_PROFILE_KEY);
    if (draftEntry.parseFailed) {
      if (!careerState) hasCorruptedData = true;
    } else if (draftEntry.found) {
      const normalized = normalizeStudentProfile(draftEntry.parsed);
      if (normalized) {
        draftProfile = normalized;
      } else if (!careerState) {
        hasCorruptedData = true;
      }
    }
  } catch {
    if (!careerState) {
      hasCorruptedData = true;
    }
  }

  let uiState = createDefaultUiState(careerState?.currentWeek ?? 1);
  try {
    const uiEntry = parseJsonEntry(storage, UI_STATE_KEY);
    if (uiEntry.parseFailed) {
      hasCorruptedData = true;
    } else if (uiEntry.found) {
      const normalized = normalizeUiState(uiEntry.parsed, careerState);
      if (normalized) {
        uiState = normalized;
      } else {
        hasCorruptedData = true;
      }
    }
  } catch {
    hasCorruptedData = true;
  }

  const effectiveDraft =
    uiState.isEditingProfile && draftProfile
      ? draftProfile
      : careerState
        ? careerState.profile
        : (draftProfile ?? blank);

  return {
    careerState,
    draftProfile: effectiveDraft,
    uiState,
    hasCorruptedData,
    corruptedMessage: hasCorruptedData ? PREPOS_MESSAGES.corruptedStorageMessage : null,
  };
}

/**
 * Persists the active career plan state to browser storage.
 */
export function saveCareerState(state: CareerPlanState, storageArg?: StorageLike): void {
  const storage = getBrowserStorage(storageArg);
  if (!storage) return;
  try {
    storage.setItem(CAREER_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Removes all persisted PrepOS state keys from browser storage.
 */
export function clearAllSavedState(storageArg?: StorageLike): void {
  const storage = getBrowserStorage(storageArg);
  if (!storage) return;
  try {
    storage.removeItem(CAREER_STATE_KEY);
    storage.removeItem(DRAFT_PROFILE_KEY);
    storage.removeItem(UI_STATE_KEY);
  } catch {
    // Ignore storage removal errors cleanly
  }
}

/**
 * Persists the in-progress onboarding draft profile to browser storage.
 */
export function saveDraftProfile(profile: StudentProfile, storageArg?: StorageLike): void {
  const storage = getBrowserStorage(storageArg);
  if (!storage) return;
  try {
    storage.setItem(DRAFT_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Persists the current UI tab and week selection to browser storage.
 */
export function saveUiState(uiState: PersistedUiState, storageArg?: StorageLike): void {
  const storage = getBrowserStorage(storageArg);
  if (!storage) return;
  try {
    storage.setItem(UI_STATE_KEY, JSON.stringify(uiState));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
