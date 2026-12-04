// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../data/demoStudent.ts';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', () => {
  return {
    GoogleGenAI: class MockGoogleGenAI {
      models = {
        generateContent: mockGenerateContent,
      };
    },
    Type: {
      OBJECT: 'OBJECT',
      STRING: 'STRING',
      ARRAY: 'ARRAY',
      INTEGER: 'INTEGER',
      NUMBER: 'NUMBER',
    },
  };
});

import { generateFullCareerPlan, generateWeeklyReplan } from './geminiService.ts';

describe('geminiService (with mocked @google/genai)', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    mockGenerateContent.mockReset();
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it('throws 503 when GEMINI_API_KEY is missing or placeholder', async () => {
    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    await expect(generateFullCareerPlan(DEMO_STUDENT_PROFILE)).rejects.toThrow(
      /not configured yet/i
    );

    delete process.env.GEMINI_API_KEY;
    await expect(
      generateWeeklyReplan({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        doneTasks: [],
        missedTasks: [],
        currentNextWeek: DEMO_ROADMAP[1],
      })
    ).rejects.toThrow(/not configured yet/i);
  });

  it('generates and normalizes full career plan without needing a real API key', async () => {
    process.env.GEMINI_API_KEY = 'fake-test-key-123456';
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        skillGap: DEMO_SKILL_GAP,
        roadmap: DEMO_ROADMAP,
        projects: DEMO_PROJECTS,
      }),
    });

    const res = await generateFullCareerPlan(DEMO_STUDENT_PROFILE);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    expect(res.roadmap).toHaveLength(4);
    expect(res.projects).toHaveLength(3);
    expect(res.skillGap.summary).toBe(DEMO_SKILL_GAP.summary);
  });

  it('generates and normalizes weekly check-in proposal', async () => {
    process.env.GEMINI_API_KEY = 'fake-test-key-123456';
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        summary: 'Carried forward missed tasks.',
        changesExplanation: ['Re-balanced Week 2'],
        proposedTheme: 'Week 2 Adjusted',
        proposedGoal: 'Recover missed DSA',
        proposedTasks: DEMO_ROADMAP[1].tasks,
      }),
    });

    const res = await generateWeeklyReplan({
      profile: DEMO_STUDENT_PROFILE,
      reviewedWeek: 1,
      doneTasks: [DEMO_ROADMAP[0].tasks[0]],
      missedTasks: DEMO_ROADMAP[0].tasks.slice(1),
      currentNextWeek: DEMO_ROADMAP[1],
      studentNote: 'Had mid-sems',
    });

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    expect(res.proposal.targetWeek).toBe(2);
    expect(res.proposal.proposedTheme).toBe('Week 2 Adjusted');
  });

  it('handles profiles without name/projects and check-ins without notes or tasks', async () => {
    process.env.GEMINI_API_KEY = 'fake-test-key-123456';
    mockGenerateContent
      .mockResolvedValueOnce({
        text: JSON.stringify({
          skillGap: DEMO_SKILL_GAP,
          roadmap: DEMO_ROADMAP,
          projects: DEMO_PROJECTS,
        }),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          summary: 'Maintained baseline plan.',
          changesExplanation: ['No missed tasks to carry over'],
          proposedTheme: 'Week 2 Baseline',
          proposedGoal: 'Stay on track',
          proposedTasks: DEMO_ROADMAP[1].tasks,
        }),
      });

    const plan = await generateFullCareerPlan({
      ...DEMO_STUDENT_PROFILE,
      name: '',
      projectsDone: [],
    });
    expect(plan.roadmap).toHaveLength(4);

    const checkIn = await generateWeeklyReplan({
      profile: DEMO_STUDENT_PROFILE,
      reviewedWeek: 1,
      doneTasks: [],
      missedTasks: [],
      currentNextWeek: DEMO_ROADMAP[1],
    });
    expect(checkIn.proposal.proposedTheme).toBe('Week 2 Baseline');
  });

  it('rejects malformed AI JSON responses cleanly for generate and check-in', async () => {
    process.env.GEMINI_API_KEY = 'fake-test-key-123456';
    mockGenerateContent.mockResolvedValue({ text: '{bad-json' });

    await expect(generateFullCareerPlan(DEMO_STUDENT_PROFILE)).rejects.toThrow(
      /Could not read the generated career plan/i
    );

    await expect(
      generateWeeklyReplan({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        doneTasks: [],
        missedTasks: [],
        currentNextWeek: DEMO_ROADMAP[1],
      })
    ).rejects.toThrow(/Could not read the generated weekly check-in plan/i);
  });
});
