import { describe, expect, it } from 'vitest';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../data/demoStudent.ts';
import {
  parseJsonSafely,
  validateAndNormalizeCareerPlan,
  validateAndNormalizeCheckInProposal,
} from './responseValidation.ts';

describe('parseJsonSafely', () => {
  it('parses fenced and raw JSON and rejects empty or corrupt strings', () => {
    expect(parseJsonSafely('```json\n{"ok":true}\n```', 'plan')).toEqual({ ok: true });
    expect(() => parseJsonSafely('   ', 'plan')).toThrow(/empty response/i);
    expect(() => parseJsonSafely('{not json', 'plan')).toThrow(/Could not read/i);
  });
});

describe('validateAndNormalizeCareerPlan', () => {
  it('normalizes task hours to profile study budget and rejects incomplete outputs', () => {
    const oversizedRoadmap = DEMO_ROADMAP.map((w) => ({
      ...w,
      tasks: w.tasks.map((t) => ({ ...t, estimatedHours: 10 })),
    }));

    const res = validateAndNormalizeCareerPlan(
      {
        skillGap: DEMO_SKILL_GAP,
        roadmap: oversizedRoadmap,
        projects: DEMO_PROJECTS,
      },
      { ...DEMO_STUDENT_PROFILE, studyHoursPerDay: 2.5 },
      'gemini-4-hydrogen'
    );

    expect(res.modelUsed).toBe('gemini-4-hydrogen');
    expect(res.roadmap).toHaveLength(4);
    expect(res.roadmap[0].tasks.every((t) => t.estimatedHours <= 2.5)).toBe(true);

    expect(() => validateAndNormalizeCareerPlan(null, DEMO_STUDENT_PROFILE, 'm')).toThrow(
      /invalid career plan/i
    );
    expect(() =>
      validateAndNormalizeCareerPlan(
        { skillGap: { summary: '' }, roadmap: DEMO_ROADMAP, projects: DEMO_PROJECTS },
        DEMO_STUDENT_PROFILE,
        'm'
      )
    ).toThrow(/empty skill gap summary/i);
    expect(() =>
      validateAndNormalizeCareerPlan(
        { skillGap: DEMO_SKILL_GAP, roadmap: [], projects: DEMO_PROJECTS },
        DEMO_STUDENT_PROFILE,
        'm'
      )
    ).toThrow(/incomplete roadmap/i);
    expect(() =>
      validateAndNormalizeCareerPlan(
        { skillGap: DEMO_SKILL_GAP, roadmap: DEMO_ROADMAP, projects: [] },
        DEMO_STUDENT_PROFILE,
        'm'
      )
    ).toThrow(/no project recommendations/i);
    expect(() =>
      validateAndNormalizeCareerPlan(
        { skillGap: null, roadmap: DEMO_ROADMAP, projects: DEMO_PROJECTS },
        DEMO_STUDENT_PROFILE,
        'm'
      )
    ).toThrow(/incomplete skill gap summary/i);
  });

  it('applies safe defaults when AI omits optional task, week, priority, and project fields', () => {
    const res = validateAndNormalizeCareerPlan(
      {
        skillGap: {
          summary: 'Solid DSA base, needs system design.',
          strengths: [{ skill: 'DSA', reason: 'Strong arrays', level: 'Strong' }],
          gaps: 'invalid',
          priorities: [{ priority: 'System Design', impact: 'Unknown', reason: 'Asked in SDE-1' }],
        },
        roadmap: [
          {
            tasks: [{ title: '' }, { title: 'Build REST API', estimatedHours: -1 }],
          },
        ],
        projects: [
          {
            title: 'Rate Limiter',
            whyItMatters: 'Demonstrates concurrency',
            features: ['Sliding window'],
            techStack: ['Node.js'],
          },
        ],
      },
      { ...DEMO_STUDENT_PROFILE, studyHoursPerDay: 3 },
      'gemini-4-hydrogen'
    );

    expect(res.skillGap.strengths[0].level).toBe('Strong');
    expect(res.skillGap.gaps).toEqual([]);
    expect(res.skillGap.priorities[0]).toMatchObject({ rank: 1, impact: 'High' });
    expect(res.roadmap[0]).toMatchObject({
      weekNumber: 1,
      theme: 'Week 1 Plan',
      goal: 'Complete planned daily tasks.',
    });
    expect(res.roadmap[0].tasks[0]).toMatchObject({
      id: 'w1-d2',
      day: 2,
      dayLabel: 'Day 2',
      focusArea: 'Core Prep',
      estimatedHours: 3,
      deliverable: 'Completed practice log',
    });
    expect(res.projects[0]).toMatchObject({
      id: 'proj-1',
      gapClosed: 'Core interview readiness',
      readmeOutline: '',
    });
  });
});

describe('validateAndNormalizeCheckInProposal', () => {
  it('validates check-in proposal fields and clamps hours', () => {
    const res = validateAndNormalizeCheckInProposal(
      {
        summary: 'Adjusted week 2',
        changesExplanation: ['Moved graphs earlier'],
        proposedTheme: 'Week 2 Recovery',
        proposedGoal: 'Finish graph BFS',
        proposedTasks: [
          {
            id: 't1',
            day: 1,
            dayLabel: 'Day 1',
            title: 'Graph BFS',
            focusArea: 'DSA',
            estimatedHours: 8,
            deliverable: '3 solved',
          },
        ],
      },
      {
        profile: { ...DEMO_STUDENT_PROFILE, studyHoursPerDay: 2 },
        reviewedWeek: 1,
        doneTasks: [],
        missedTasks: [],
        currentNextWeek: DEMO_ROADMAP[1],
      },
      'gemini-4-hydrogen'
    );

    expect(res.proposal.targetWeek).toBe(2);
    expect(res.proposal.proposedTasks[0].estimatedHours).toBe(2);

    expect(() =>
      validateAndNormalizeCheckInProposal(
        null,
        {
          profile: DEMO_STUDENT_PROFILE,
          reviewedWeek: 1,
          doneTasks: [],
          missedTasks: [],
          currentNextWeek: DEMO_ROADMAP[1],
        },
        'm'
      )
    ).toThrow(/invalid check-in proposal/i);

    expect(() =>
      validateAndNormalizeCheckInProposal(
        { summary: 'S', proposedTheme: '', proposedGoal: 'G', proposedTasks: [] },
        {
          profile: DEMO_STUDENT_PROFILE,
          reviewedWeek: 1,
          doneTasks: [],
          missedTasks: [],
          currentNextWeek: DEMO_ROADMAP[1],
        },
        'm'
      )
    ).toThrow(/incomplete weekly re-plan/i);

    const normalizedWithDefaults = validateAndNormalizeCareerPlan(
      {
        skillGap: {
          summary: 'Need SQL',
          strengths: [{ skill: '', reason: '' }],
          gaps: [{ skill: 'SQL', reason: 'Practice joins' }],
          priorities: 'not-array',
        },
        roadmap: [
          { weekNumber: 9, theme: 'Final Sprint', goal: 'Review', tasks: [{ title: 'Mock' }] },
        ],
        projects: [{ title: 'PrepTracker', whyItMatters: 'Demonstrates SQL' }],
      },
      { ...DEMO_STUDENT_PROFILE, studyHoursPerDay: 2 },
      'm'
    );
    expect(normalizedWithDefaults.roadmap[0].weekNumber).toBe(4);
    expect(normalizedWithDefaults.skillGap.priorities).toEqual([]);
  });

  it('rejects non-array projects/roadmap and covers week 3 check-in clamping', () => {
    expect(() =>
      validateAndNormalizeCareerPlan(
        {
          skillGap: {
            summary: 'Need SQL',
            strengths: 'not-array',
            gaps: [{ skill: 'SQL', reason: 'Practice joins' }],
            priorities: [{ priority: 'SQL', impact: 'Medium', reason: 'Joins' }],
          },
          roadmap: [
            { weekNumber: 9, theme: 'Final', goal: 'Mock', tasks: [{ title: 'Mock loop' }] },
          ],
          projects: 'not-array',
        },
        DEMO_STUDENT_PROFILE,
        'm'
      )
    ).toThrow(/no project recommendations/i);

    expect(() =>
      validateAndNormalizeCareerPlan(
        {
          skillGap: DEMO_SKILL_GAP,
          roadmap: 'not-array',
          projects: DEMO_PROJECTS,
        },
        DEMO_STUDENT_PROFILE,
        'm'
      )
    ).toThrow(/incomplete roadmap/i);

    const w3Res = validateAndNormalizeCheckInProposal(
      {
        summary: 'Week 4 polish',
        changesExplanation: ['Added mock loops'],
        proposedTheme: 'Mock Loops',
        proposedGoal: 'Ace interviews',
        proposedTasks: [{ title: 'Mock' }],
      },
      {
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 3,
        doneTasks: [],
        missedTasks: [],
        currentNextWeek: DEMO_ROADMAP[3],
      },
      'm'
    );
    expect(w3Res.proposal.targetWeek).toBe(4);
  });
});
