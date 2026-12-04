import { describe, expect, it } from 'vitest';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../data/demoStudent.ts';
import type { CareerPlanState, StorageLike } from '../types/prepos.ts';
import {
  CAREER_STATE_KEY,
  clearAllSavedState,
  DRAFT_PROFILE_KEY,
  restoreWorkspaceFromStorage,
  saveCareerState,
  saveDraftProfile,
  saveUiState,
  UI_STATE_KEY,
} from './storage.ts';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('storage workspace persistence & recovery', () => {
  it('handles empty storage cleanly', () => {
    const storage = createMemoryStorage();
    const res = restoreWorkspaceFromStorage(storage);

    expect(res.careerState).toBeNull();
    expect(res.hasCorruptedData).toBe(false);
    expect(res.corruptedMessage).toBeNull();
    expect(res.uiState.activeTab).toBe('skill-gap');
    expect(res.uiState.selectedWeek).toBe(1);
    expect(res.uiState.isEditingProfile).toBe(false);
    expect(res.draftProfile.skills.length).toBeGreaterThan(0);
  });

  it('restores profile, plan, ticked tasks, and current page', () => {
    const storage = createMemoryStorage();
    const roadmap = DEMO_ROADMAP.map((w) => ({
      ...w,
      tasks: w.tasks.map((t) => ({ ...t })),
    }));
    roadmap[1].tasks[2].completed = true;

    const state: CareerPlanState = {
      profile: DEMO_STUDENT_PROFILE,
      skillGap: DEMO_SKILL_GAP,
      roadmap,
      projects: DEMO_PROJECTS,
      currentWeek: 2,
      pendingCheckIn: null,
      checkInHistory: [],
      isSampleFallback: false,
      generatedAt: '2026-12-02T10:00:00.000Z',
    };

    saveCareerState(state, storage);
    saveDraftProfile(DEMO_STUDENT_PROFILE, storage);
    saveUiState(
      {
        activeTab: 'roadmap',
        selectedWeek: 2,
        reviewedWeek: 2,
        isEditingProfile: false,
      },
      storage
    );

    const restored = restoreWorkspaceFromStorage(storage);
    expect(restored.hasCorruptedData).toBe(false);
    expect(restored.careerState?.profile.name).toBe(DEMO_STUDENT_PROFILE.name);
    expect(restored.careerState?.roadmap[1].tasks[2].completed).toBe(true);
    expect(restored.uiState.activeTab).toBe('roadmap');
    expect(restored.uiState.selectedWeek).toBe(2);
    expect(restored.uiState.reviewedWeek).toBe(2);
  });

  it('recovers partial or old saved data without crashing', () => {
    const oldPartialPlan = {
      profile: {
        name: 'Riya',
        year: '4th Year',
        branch: 'IT',
        targetRole: 'Backend Engineer',
      },
      skillGap: {
        summary: 'Old format summary',
        strengths: [{ skill: 'Java', reason: 'Strong OOP' }],
      },
      roadmap: [
        {
          weekNumber: 1,
          theme: 'Core DSA',
          tasks: [
            {
              id: 'legacy-1',
              title: 'Solve 5 array problems',
              completed: true,
            },
          ],
        },
      ],
    };

    const storage = createMemoryStorage({
      [CAREER_STATE_KEY]: JSON.stringify(oldPartialPlan),
      [DRAFT_PROFILE_KEY]: JSON.stringify({ targetRole: 'Backend Engineer' }),
    });

    const restored = restoreWorkspaceFromStorage(storage);
    expect(restored.hasCorruptedData).toBe(false);
    expect(restored.careerState?.profile.name).toBe('Riya');
    expect(restored.careerState?.profile.targetCompanies).toEqual([]);
    expect(restored.careerState?.skillGap.gaps).toEqual([]);
    expect(restored.careerState?.roadmap[0].tasks[0].completed).toBe(true);
    expect(restored.careerState?.roadmap[0].tasks[0].estimatedHours).toBe(1);
    expect(restored.uiState.activeTab).toBe('skill-gap');
  });

  it('detects corrupted JSON and incompatible structures and resets cleanly', () => {
    const brokenJsonStorage = createMemoryStorage({
      [CAREER_STATE_KEY]: '{broken json',
    });
    const res1 = restoreWorkspaceFromStorage(brokenJsonStorage);
    expect(res1.hasCorruptedData).toBe(true);
    expect(res1.corruptedMessage).toBeTruthy();
    expect(res1.careerState).toBeNull();

    clearAllSavedState(brokenJsonStorage);
    expect(brokenJsonStorage.getItem(CAREER_STATE_KEY)).toBeNull();

    const invalidObjStorage = createMemoryStorage({
      [CAREER_STATE_KEY]: JSON.stringify({
        profile: { targetRole: 'SDE' },
        roadmap: 'invalid-string',
      }),
      [UI_STATE_KEY]: '{not-valid',
    });
    const res2 = restoreWorkspaceFromStorage(invalidObjStorage);
    expect(res2.hasCorruptedData).toBe(true);
    expect(res2.corruptedMessage).toBeTruthy();
  });

  it('detects corrupted draft profile when no career state exists and handles throwing storage', () => {
    const badDraftStorage = createMemoryStorage({
      [DRAFT_PROFILE_KEY]: '{bad-draft',
    });
    expect(restoreWorkspaceFromStorage(badDraftStorage).hasCorruptedData).toBe(true);

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };

    const res = restoreWorkspaceFromStorage(throwingStorage);
    expect(res.hasCorruptedData).toBe(true);
    expect(() => saveCareerState(res.careerState!, throwingStorage)).not.toThrow();
    expect(() => saveDraftProfile(res.draftProfile, throwingStorage)).not.toThrow();
    expect(() => saveUiState(res.uiState, throwingStorage)).not.toThrow();
    expect(() => clearAllSavedState(throwingStorage)).not.toThrow();
  });

  it('handles editing profile draft restoration, non-blocking invalid draft when plan exists, and unavailable localStorage', () => {
    // 1. Valid career plan + isEditingProfile=true restores separate draftProfile
    const planState: CareerPlanState = {
      profile: DEMO_STUDENT_PROFILE,
      skillGap: DEMO_SKILL_GAP,
      roadmap: DEMO_ROADMAP,
      projects: DEMO_PROJECTS,
      currentWeek: 1,
      pendingCheckIn: null,
      checkInHistory: [],
      isSampleFallback: false,
      generatedAt: '2026-12-03T00:00:00.000Z',
    };

    const editingStorage = createMemoryStorage({
      [CAREER_STATE_KEY]: JSON.stringify(planState),
      [DRAFT_PROFILE_KEY]: JSON.stringify({ ...DEMO_STUDENT_PROFILE, name: 'Draft Edit' }),
      [UI_STATE_KEY]: JSON.stringify({
        activeTab: 'roadmap',
        selectedWeek: 2,
        isEditingProfile: true,
      }),
    });
    const restoredEditing = restoreWorkspaceFromStorage(editingStorage);
    expect(restoredEditing.draftProfile.name).toBe('Draft Edit');
    expect(restoredEditing.uiState.isEditingProfile).toBe(true);

    // 2. Valid career plan + broken draft JSON should NOT trigger corrupted warning if careerState is valid
    const planWithBadDraft = createMemoryStorage({
      [CAREER_STATE_KEY]: JSON.stringify(planState),
      [DRAFT_PROFILE_KEY]: '{broken',
      [UI_STATE_KEY]: '[]',
    });
    const restoredWithBadUi = restoreWorkspaceFromStorage(planWithBadDraft);
    expect(restoredWithBadUi.careerState).not.toBeNull();
    expect(restoredWithBadUi.hasCorruptedData).toBe(true);

    const planWithUnrecognizedDraft = createMemoryStorage({
      [CAREER_STATE_KEY]: JSON.stringify(planState),
      [DRAFT_PROFILE_KEY]: JSON.stringify({ unknownField: 123 }),
    });
    expect(restoreWorkspaceFromStorage(planWithUnrecognizedDraft).hasCorruptedData).toBe(false);

    // 3. Throwing window.localStorage getter returns clean fallback without throwing
    const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('Access denied');
      },
    });
    try {
      const noStorageRes = restoreWorkspaceFromStorage();
      expect(noStorageRes.careerState).toBeNull();
      expect(noStorageRes.hasCorruptedData).toBe(false);
      expect(() => saveCareerState(planState)).not.toThrow();
      expect(() => saveDraftProfile(DEMO_STUDENT_PROFILE)).not.toThrow();
      expect(() => saveUiState(noStorageRes.uiState)).not.toThrow();
      expect(() => clearAllSavedState()).not.toThrow();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window, 'localStorage', originalDescriptor);
      }
    }
  });
});
