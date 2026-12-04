import { describe, expect, it } from 'vitest';
import { DEMO_ROADMAP, DEMO_STUDENT_PROFILE } from '../data/demoStudent.ts';
import type { StudentProfile } from '../types/prepos.ts';
import {
  applyCheckInPlan,
  computeOverallProgress,
  extractFriendlyErrorMessage,
  summarizeWeekProgress,
  toggleTaskCompletion,
  validateStudentProfile,
} from './planLogic.ts';

describe('validateStudentProfile', () => {
  it('accepts valid demo student profile', () => {
    const res = validateStudentProfile(DEMO_STUDENT_PROFILE);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
  });

  it('catches missing required fields without silent fallback', () => {
    const invalid = {
      year: '2nd Year',
      branch: '',
      targetRole: ' ',
      targetCompanies: [],
      skills: [],
      projectsDone: [],
      studyHoursPerDay: 0,
    } as StudentProfile;

    const res = validateStudentProfile(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors.branch).toBeTruthy();
    expect(res.errors.targetRole).toBeTruthy();
    expect(res.errors.targetCompanies).toBeTruthy();
    expect(res.errors.skills).toBeTruthy();
    expect(res.errors.studyHoursPerDay).toBeTruthy();
  });

  it('rejects invalid academic year, oversized strings, too many items, and out-of-range ratings', () => {
    const res = validateStudentProfile({
      name: 'A'.repeat(105),
      year: '5th Year' as StudentProfile['year'],
      branch: 'B'.repeat(105),
      targetRole: 'R'.repeat(125),
      targetCompanies: ['C'.repeat(85)],
      skills: [{ name: '', rating: 3 }],
      projectsDone: Array.from({ length: 21 }, (_, idx) => `Proj ${idx}`),
      studyHoursPerDay: 15,
    });

    expect(res.valid).toBe(false);
    expect(res.errors.name).toBeTruthy();
    expect(res.errors.year).toBeTruthy();
    expect(res.errors.branch).toBeTruthy();
    expect(res.errors.targetRole).toBeTruthy();
    expect(res.errors.targetCompanies).toBeTruthy();
    expect(res.errors.skills).toBeTruthy();
    expect(res.errors.projectsDone).toBeTruthy();
    expect(res.errors.studyHoursPerDay).toBeTruthy();
  });

  it('rejects too many companies/skills and oversized project descriptions', () => {
    const res = validateStudentProfile({
      year: '3rd Year',
      branch: 'CSE',
      targetRole: 'SDE-1',
      targetCompanies: Array.from({ length: 21 }, (_, idx) => `Company ${idx}`),
      skills: Array.from({ length: 26 }, (_, idx) => ({ name: `Skill ${idx}`, rating: 3 })),
      projectsDone: ['P'.repeat(185)],
      studyHoursPerDay: Number.NaN,
    });

    expect(res.valid).toBe(false);
    expect(res.errors.targetCompanies).toBeTruthy();
    expect(res.errors.skills).toBeTruthy();
    expect(res.errors.projectsDone).toBeTruthy();
    expect(res.errors.studyHoursPerDay).toBeTruthy();
  });
});

describe('toggleTaskCompletion & progress summaries', () => {
  it('toggles task immutably and updates week and overall progress summaries', () => {
    const updated = toggleTaskCompletion(DEMO_ROADMAP, 1, 'w1-d1');
    expect(DEMO_ROADMAP[0].tasks[0].completed).toBe(false);
    expect(updated[0].tasks[0].completed).toBe(true);
    expect(updated[1]).toBe(DEMO_ROADMAP[1]);

    const week1Summary = summarizeWeekProgress(updated[0]);
    expect(week1Summary.completed).toBe(1);
    expect(week1Summary.missed).toBe(6);
    expect(week1Summary.total).toBe(7);
    expect(week1Summary.completedHours).toBe(1.5);

    const overall = computeOverallProgress(updated);
    expect(overall.completedTasks).toBe(1);
    expect(overall.totalTasks).toBe(28);
    expect(overall.overallPct).toBe(4);
  });

  it('handles undefined/empty weeks and empty roadmaps gracefully', () => {
    expect(summarizeWeekProgress(undefined)).toEqual({
      total: 0,
      completed: 0,
      missed: 0,
      completionPct: 0,
      doneTasks: [],
      missedTasks: [],
      plannedHours: 0,
      completedHours: 0,
    });

    expect(computeOverallProgress([])).toEqual({
      totalTasks: 0,
      completedTasks: 0,
      overallPct: 0,
      totalHoursPlanned: 0,
      totalHoursCompleted: 0,
    });
  });
});

describe('applyCheckInPlan', () => {
  it('replaces target week while keeping other weeks untouched', () => {
    const updated = applyCheckInPlan(
      DEMO_ROADMAP,
      2,
      'Calibrated Week 2',
      'Focus on missed graph tasks',
      [
        {
          id: 'new-1',
          day: 1,
          dayLabel: 'Day 1 · Mon',
          title: 'Graph BFS Review',
          focusArea: 'DSA',
          estimatedHours: 2,
          deliverable: '3 solved problems',
          completed: false,
        },
      ]
    );

    expect(updated[1].theme).toBe('Calibrated Week 2');
    expect(updated[1].tasks).toHaveLength(1);
    expect(updated[0].tasks).toHaveLength(7);
  });

  it('appends a new week if targetWeek does not yet exist and clamps invalid hours', () => {
    const updated = applyCheckInPlan([DEMO_ROADMAP[0]], 2, 'Week 2', 'Goal 2', [
      {
        id: '',
        day: 0,
        dayLabel: 'Day 1',
        title: 'Task',
        focusArea: 'DSA',
        estimatedHours: 0,
        deliverable: 'Done',
        completed: false,
      },
    ]);

    expect(updated).toHaveLength(2);
    expect(updated[1].tasks[0].id).toBe('w2-d1');
    expect(updated[1].tasks[0].day).toBe(1);
    expect(updated[1].tasks[0].estimatedHours).toBe(1);
  });
});

describe('extractFriendlyErrorMessage', () => {
  it('hides raw JSON, stack traces, empty strings, and overly long messages', () => {
    const jsonErr = new Error('{"error":{"code":503,"message":"Service Unavailable"}}');
    const friendly = extractFriendlyErrorMessage(jsonErr);
    expect(friendly).not.toContain('{');
    expect(friendly).not.toContain('"error"');

    expect(extractFriendlyErrorMessage(null)).toContain('Something went wrong');
    expect(extractFriendlyErrorMessage('   ')).toContain('temporarily unavailable');
    expect(extractFriendlyErrorMessage({ message: 'TypeError: bad property' })).toContain(
      'temporarily unavailable'
    );
    expect(extractFriendlyErrorMessage(new Error('x'.repeat(230)))).toContain('temporary delay');

    const cleanErr = new Error('Please check your target role and retry.');
    expect(extractFriendlyErrorMessage(cleanErr)).toBe('Please check your target role and retry.');
  });
});
