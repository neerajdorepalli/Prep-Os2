import { describe, expect, it } from 'vitest';
import { DEMO_ROADMAP, DEMO_STUDENT_PROFILE } from '../data/demoStudent.ts';
import { validateCheckInRequest, validateGenerateRequest } from './validation.ts';

describe('server validation', () => {
  it('validates and trims valid generate payloads', () => {
    const res = validateGenerateRequest({
      profile: {
        ...DEMO_STUDENT_PROFILE,
        name: '  Aarav Sharma  ',
        branch: '  CSE  ',
        targetRole: '  SDE-1  ',
      },
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.name).toBe('Aarav Sharma');
      expect(res.data.branch).toBe('CSE');
      expect(res.data.targetRole).toBe('SDE-1');
    }
  });

  it('rejects non-object generate bodies and invalid profile fields', () => {
    expect(validateGenerateRequest(null).ok).toBe(false);
    expect(validateGenerateRequest({ profile: 'bad' }).ok).toBe(false);

    const invalidRes = validateGenerateRequest({
      profile: {
        ...DEMO_STUDENT_PROFILE,
        targetCompanies: [],
      },
    });
    expect(invalidRes.ok).toBe(false);
    if (!invalidRes.ok) {
      expect(invalidRes.fieldErrors?.targetCompanies).toBeTruthy();
    }
  });

  it('validates valid check-in payloads and rejects invalid week/note/task inputs', () => {
    const valid = validateCheckInRequest({
      profile: DEMO_STUDENT_PROFILE,
      reviewedWeek: 1,
      doneTasks: [DEMO_ROADMAP[0].tasks[0]],
      missedTasks: DEMO_ROADMAP[0].tasks.slice(1),
      currentNextWeek: DEMO_ROADMAP[1],
      studentNote: '  Need extra SQL practice  ',
    });

    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.studentNote).toBe('Need extra SQL practice');
    }

    expect(validateCheckInRequest(null).ok).toBe(false);
    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 4,
        currentNextWeek: DEMO_ROADMAP[1],
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: DEMO_ROADMAP[1],
        studentNote: 'N'.repeat(1005),
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: DEMO_ROADMAP[1],
        studentNote: 123,
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: { weekNumber: 9, theme: 'T', goal: 'G', tasks: [] },
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: DEMO_ROADMAP[1],
        doneTasks: Array.from({ length: 15 }, () => DEMO_ROADMAP[0].tasks[0]),
      }).ok
    ).toBe(false);

    expect(
      validateGenerateRequest({
        profile: {
          ...DEMO_STUDENT_PROFILE,
          year: '5th Year',
          branch: '',
          studyHoursPerDay: 99,
          skills: [{ name: '', rating: 9 }],
          projectsDone: 'not-array',
        },
      }).ok
    ).toBe(false);

    expect(
      validateGenerateRequest({
        profile: {
          ...DEMO_STUDENT_PROFILE,
          skills: Array.from({ length: 26 }, () => ({ name: 'DSA', rating: 3 })),
        },
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: {
          weekNumber: 2,
          theme: 'T',
          goal: 'G',
          tasks: ['invalid-task'],
        },
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: { ...DEMO_STUDENT_PROFILE, targetCompanies: [] },
        reviewedWeek: 1,
        currentNextWeek: DEMO_ROADMAP[1],
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: {
          weekNumber: 2,
          theme: 'T'.repeat(205),
          goal: 'G',
          tasks: [],
        },
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: DEMO_ROADMAP[1],
        doneTasks: [{ ...DEMO_ROADMAP[0].tasks[0], title: 'A'.repeat(250) }],
      }).ok
    ).toBe(false);

    const fallbackTaskCheckIn = validateCheckInRequest({
      profile: DEMO_STUDENT_PROFILE,
      reviewedWeek: 1,
      currentNextWeek: DEMO_ROADMAP[1],
      doneTasks: [{ title: 'Solved 2 medium graphs', estimatedHours: -1 }],
    });
    expect(fallbackTaskCheckIn.ok).toBe(true);
    if (fallbackTaskCheckIn.ok) {
      expect(fallbackTaskCheckIn.data.doneTasks[0]).toMatchObject({
        id: 'task-1',
        day: 1,
        dayLabel: 'Day 1',
        focusArea: 'Core Prep',
        estimatedHours: 1,
      });
    }

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: {
          weekNumber: 2,
          theme: 'Week 2',
          goal: 'G'.repeat(500),
          tasks: [],
        },
      }).ok
    ).toBe(false);

    expect(
      validateCheckInRequest({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        currentNextWeek: {
          weekNumber: 2,
          theme: 'Week 2',
          goal: 'Finish SQL',
          tasks: 'invalid-tasks',
        },
      }).ok
    ).toBe(false);
  });
});
