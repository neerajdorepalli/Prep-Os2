import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../data/demoStudent.ts';
import { requestGeneratedCareerPlan, requestWeeklyCheckIn } from './preposApi.ts';

describe('preposApi client service', () => {
  it('returns parsed career plan and rejects incomplete payloads', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          skillGap: DEMO_SKILL_GAP,
          roadmap: DEMO_ROADMAP,
          projects: DEMO_PROJECTS,
          modelUsed: 'gemini-4-hydrogen',
        }),
        { status: 200 }
      )
    );

    const res = await requestGeneratedCareerPlan(DEMO_STUDENT_PROFILE);
    expect(res.roadmap).toHaveLength(4);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ skillGap: DEMO_SKILL_GAP }), { status: 200 })
    );
    await expect(requestGeneratedCareerPlan(DEMO_STUDENT_PROFILE)).rejects.toThrow(
      /incomplete plan/i
    );
  });

  it('surfaces backend error JSON messages and timeout messages cleanly', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Rate limit hit' }), { status: 429 })
      )
      .mockResolvedValueOnce(new Response('not-json', { status: 500 }));

    await expect(requestGeneratedCareerPlan(DEMO_STUDENT_PROFILE)).rejects.toThrow(
      'Rate limit hit'
    );
    await expect(
      requestWeeklyCheckIn({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        doneTasks: [],
        missedTasks: [],
        currentNextWeek: DEMO_ROADMAP[1],
      })
    ).rejects.toThrow(/Career Agent could not connect/i);
  });

  it('aborts and throws timeout message when request exceeds timeoutMs', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        })
    );

    await expect(requestGeneratedCareerPlan(DEMO_STUDENT_PROFILE, 15)).rejects.toThrow(
      /longer than 60 seconds/i
    );
  });
});
