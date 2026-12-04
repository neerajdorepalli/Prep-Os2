import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../data/demoStudent.ts';
import type { CareerPlanState } from '../types/prepos.ts';
import { CAREER_STATE_KEY, UI_STATE_KEY } from '../utils/storage.ts';
import { usePrepOSWorkspace } from './usePrepOSWorkspace.ts';

function seedCareerState(overrides: Partial<CareerPlanState> = {}): CareerPlanState {
  return {
    profile: { ...DEMO_STUDENT_PROFILE, isDemoStudent: false, name: 'Test User' },
    skillGap: DEMO_SKILL_GAP,
    roadmap: DEMO_ROADMAP,
    projects: DEMO_PROJECTS,
    currentWeek: 1,
    pendingCheckIn: null,
    checkInHistory: [],
    isSampleFallback: false,
    generatedAt: '2026-12-03T00:00:00.000Z',
    ...overrides,
  };
}

describe('usePrepOSWorkspace hook edge cases & concurrency guards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('guards against concurrent AI submissions and matches demo profile by name + targetRole', async () => {
    let resolveFetch: ((res: Response) => void) | undefined;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const { result } = renderHook(() => usePrepOSWorkspace());

    // Enter edit profile when no careerState exists -> no-op
    act(() => {
      result.current.enterEditProfile();
    });
    expect(result.current.isEditingProfile).toBe(false);

    // Start first generate submission and attempt a second concurrent submission
    let firstPromise: Promise<void>;
    act(() => {
      firstPromise = result.current.submitProfileToAI({
        ...DEMO_STUDENT_PROFILE,
        isDemoStudent: false,
      });
    });

    await act(async () => {
      await result.current.submitProfileToAI(DEMO_STUDENT_PROFILE);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Reject first fetch -> matched demo profile by name + targetRole should use sample fallback
    resolveFetch!(new Response(JSON.stringify({ error: '503' }), { status: 503 }));
    await act(async () => {
      await firstPromise!;
    });

    expect(result.current.careerState?.isSampleFallback).toBe(true);
    expect(result.current.careerState?.profile.isDemoStudent).toBe(true);
  });

  it('guards concurrent check-ins, skips check-in without careerState, clamps reviewedWeek, and manages proposals', async () => {
    const { result: emptyHook } = renderHook(() => usePrepOSWorkspace());
    await act(async () => {
      await emptyHook.current.handleRunCheckIn(1, 'note');
    });
    act(() => {
      emptyHook.current.handleToggleTask(1, 'w1-d1');
      emptyHook.current.discardProposal();
      emptyHook.current.commitProposal(
        {
          reviewedWeek: 1,
          targetWeek: 2,
          summary: 'S',
          changesExplanation: [],
          proposedTheme: 'T',
          proposedGoal: 'G',
          proposedTasks: DEMO_ROADMAP[0].tasks,
          createdAt: '2026-12-03T00:00:00.000Z',
          status: 'pending',
        },
        'T',
        'G',
        DEMO_ROADMAP[0].tasks,
        '',
        'accepted'
      );
    });
    expect(emptyHook.current.careerState).toBeNull();

    // Seed existing career state with pending proposal and test concurrency + discard + week clamping
    window.localStorage.setItem(CAREER_STATE_KEY, JSON.stringify(seedCareerState()));

    let resolveCheckIn: ((res: Response) => void) | undefined;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveCheckIn = resolve;
        })
    );

    const { result } = renderHook(() => usePrepOSWorkspace());

    // openCheckInForWeek(4) should clamp reviewedWeek to 3
    act(() => {
      result.current.openCheckInForWeek(4);
    });
    expect(result.current.reviewedWeek).toBe(3);
    expect(result.current.activeTab).toBe('agent');

    // changeReviewedWeek updates reviewedWeek cleanly
    act(() => {
      result.current.changeReviewedWeek(2);
    });
    expect(result.current.reviewedWeek).toBe(2);

    // Concurrent handleRunCheckIn only fires once
    let checkInPromise: Promise<void>;
    act(() => {
      checkInPromise = result.current.handleRunCheckIn(2, 'Busy');
    });
    await act(async () => {
      await result.current.handleRunCheckIn(2, 'Busy again');
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveCheckIn!(
      new Response(
        JSON.stringify({
          proposal: {
            reviewedWeek: 2,
            targetWeek: 3,
            summary: 'Adapted Week 3',
            changesExplanation: ['Balanced'],
            proposedTheme: 'Theme 3',
            proposedGoal: 'Goal 3',
            proposedTasks: DEMO_ROADMAP[2].tasks,
            createdAt: '2026-12-03T00:00:00.000Z',
            status: 'pending',
          },
          modelUsed: 'gemini-4-hydrogen',
        }),
        { status: 200 }
      )
    );
    await act(async () => {
      await checkInPromise!;
    });
    expect(result.current.careerState?.pendingCheckIn?.targetWeek).toBe(3);

    act(() => {
      result.current.discardProposal();
    });
    expect(result.current.careerState?.pendingCheckIn).toBeNull();
  });

  it('does not overwrite corrupted storage UI state and clears generate error on dismiss', async () => {
    window.localStorage.setItem(CAREER_STATE_KEY, '{corrupt');
    const { result } = renderHook(() => usePrepOSWorkspace());

    expect(result.current.corruptedStorageError).toBeTruthy();
    expect(window.localStorage.getItem(UI_STATE_KEY)).toBeNull();

    act(() => {
      result.current.handleDraftChange({
        ...DEMO_STUDENT_PROFILE,
        name: 'Updated Name',
      });
      result.current.dismissGenerateError();
    });
    expect(result.current.generateError).toBeNull();

    // returnToActivePlan leaves isEditingProfile unchanged when no plan exists
    act(() => {
      result.current.returnToActivePlan();
    });
    expect(result.current.careerState).toBeNull();
  });

  it('uses offline fallback proposal when demo student weekly check-in API fails', async () => {
    window.localStorage.setItem(
      CAREER_STATE_KEY,
      JSON.stringify(
        seedCareerState({
          profile: { ...DEMO_STUDENT_PROFILE, isDemoStudent: true },
        })
      )
    );
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: '503 overloaded' }), { status: 503 })
    );

    const { result } = renderHook(() => usePrepOSWorkspace());

    await act(async () => {
      await result.current.handleRunCheckIn(1, 'Need more SQL');
    });

    expect(result.current.careerState?.isSampleFallback).toBe(true);
    expect(result.current.careerState?.pendingCheckIn?.targetWeek).toBe(2);
    expect(result.current.checkInError).toBeNull();
  });
});
