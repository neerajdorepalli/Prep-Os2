import { describe, expect, it } from 'vitest';
import {
  clampSkillLevel,
  clampWeekNumber,
  createBlankProfile,
  createDefaultUiState,
  isPlainObject,
  normalizeCareerState,
  normalizeStudentProfile,
  normalizeUiState,
  toStringArray,
} from './normalizers.ts';

describe('normalizers helpers', () => {
  it('validates plain objects and string arrays', () => {
    expect(isPlainObject({ a: 1 })).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
    expect(toStringArray([' Atlassian ', '', 123, 'Razorpay'])).toEqual(['Atlassian', 'Razorpay']);
    expect(toStringArray('not-array')).toEqual([]);
  });

  it('clamps skill levels and week numbers safely', () => {
    expect(clampSkillLevel('not-a-number')).toBe(2);
    expect(clampSkillLevel(0)).toBe(1);
    expect(clampSkillLevel(2)).toBe(2);
    expect(clampSkillLevel(3)).toBe(3);
    expect(clampSkillLevel(4)).toBe(4);
    expect(clampSkillLevel(9)).toBe(5);

    expect(clampWeekNumber('bad', 2)).toBe(2);
    expect(clampWeekNumber(-3)).toBe(1);
    expect(clampWeekNumber(10)).toBe(4);
  });

  it('creates default blank profile and UI state', () => {
    const blank = createBlankProfile();
    expect(blank.skills.length).toBeGreaterThan(0);
    expect(blank.isDemoStudent).toBe(false);

    const ui = createDefaultUiState(4);
    expect(ui.selectedWeek).toBe(4);
    expect(ui.reviewedWeek).toBe(3);
  });

  it('normalizes profiles, rejects unrelated objects, and falls back invalid fields', () => {
    expect(normalizeStudentProfile('bad')).toBeNull();
    expect(normalizeStudentProfile({ unrelatedKey: true })).toBeNull();

    const normalized = normalizeStudentProfile({
      year: 'Invalid Year',
      branch: '',
      skills: [
        { name: '  ', rating: 5 },
        { name: 'React', rating: 9 },
      ],
      studyHoursPerDay: 99,
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.year).toBe('3rd Year');
    expect(normalized?.branch).toBe('');
    expect(normalized?.skills).toEqual([{ name: 'React', rating: 5 }]);
    expect(normalized?.studyHoursPerDay).toBe(2.5);
  });

  it('normalizes pendingCheckIn, checkInHistory, projects, and rejects invalid roadmap structures', () => {
    expect(normalizeCareerState({ profile: { targetRole: 'SDE' } })).toBeNull();
    expect(
      normalizeCareerState({
        profile: { targetRole: 'SDE' },
        roadmap: [{ tasks: 'not-an-array' }],
      })
    ).toBeNull();

    const state = normalizeCareerState({
      profile: { targetRole: 'SDE-1' },
      skillGap: {
        summary: 'Summary',
        strengths: [{ skill: 'TS', reason: 'Strong', level: '4/5' }],
        gaps: [{ skill: 'LLD', reason: 'Needs work' }],
        priorities: [{ rank: 1, priority: 'LLD', impact: 'Unknown', reason: 'Crucial' }],
      },
      roadmap: [
        {
          weekNumber: 2,
          tasks: [{ title: 'Solve DP', estimatedHours: 2 }],
        },
      ],
      projects: [{ title: 'IdemPay', features: ['Idempotency'], techStack: ['TS'] }],
      pendingCheckIn: {
        reviewedWeek: 1,
        targetWeek: 2,
        proposedTheme: 'Theme',
        proposedTasks: [{ title: 'Catch up' }],
        status: 'edited',
      },
      checkInHistory: [
        {
          reviewedWeek: 1,
          targetWeek: 2,
          doneCount: 5,
          missedCount: 2,
          actionTaken: 'edited',
        },
      ],
    });

    expect(state?.skillGap.priorities[0].impact).toBe('High');
    expect(state?.pendingCheckIn?.status).toBe('edited');
    expect(state?.checkInHistory[0].actionTaken).toBe('edited');

    const ui = normalizeUiState(
      { activeTab: 'roadmap', selectedWeek: 4, isEditingProfile: true },
      state
    );
    expect(ui?.selectedWeek).toBe(2);
    expect(ui?.isEditingProfile).toBe(true);
    expect(normalizeUiState('bad', state)).toBeNull();

    // Non-object skillGap falls back cleanly while non-array roadmap with valid skillGap returns null
    const fallbackGapState = normalizeCareerState({
      profile: { targetRole: 'SDE' },
      roadmap: [{ weekNumber: 1, tasks: [{ title: 'DSA', estimatedHours: -2 }] }],
      skillGap: 'invalid',
      pendingCheckIn: { proposedTheme: 'Theme', proposedTasks: 'not-array' },
      checkInHistory: 'not-array',
      projects: 'not-array',
    });
    expect(fallbackGapState?.skillGap).toEqual({
      summary: '',
      strengths: [],
      gaps: [],
      priorities: [],
    });
    expect(fallbackGapState?.pendingCheckIn).toBeNull();
    expect(fallbackGapState?.roadmap[0].tasks[0].estimatedHours).toBe(1);

    expect(
      normalizeCareerState({
        profile: { targetRole: 'SDE' },
        skillGap: { summary: 'Valid' },
        roadmap: 'invalid-string',
      })
    ).toBeNull();

    const uiMissingWeek = normalizeUiState(
      { activeTab: 'invalid-tab', selectedWeek: 4, reviewedWeek: 3 },
      state
    );
    expect(uiMissingWeek).toMatchObject({
      activeTab: 'skill-gap',
      selectedWeek: 2,
      reviewedWeek: 3,
      isEditingProfile: false,
    });

    const uiWithoutPlan = normalizeUiState({ activeTab: 'projects', isEditingProfile: true }, null);
    expect(uiWithoutPlan).toMatchObject({
      activeTab: 'skill-gap',
      isEditingProfile: false,
    });
  });
});
