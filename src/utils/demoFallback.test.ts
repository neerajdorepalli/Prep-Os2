import { describe, expect, it, vi } from 'vitest';
import { DEMO_ROADMAP } from '../data/demoStudent.ts';
import { buildDemoFallbackPlan, createDemoFallbackCheckIn } from './demoFallback.ts';
import { scrollToTop } from './dom.ts';

describe('demoFallback helpers', () => {
  it('builds a sample fallback plan with independent cloned task arrays', () => {
    const plan = buildDemoFallbackPlan(true);
    expect(plan.isSampleFallback).toBe(true);
    expect(plan.roadmap).toHaveLength(4);
    expect(plan.projects).toHaveLength(3);

    plan.roadmap[0].tasks[0].completed = true;
    expect(DEMO_ROADMAP[0].tasks[0].completed).toBe(false);
  });

  it('creates adaptive fallback check-in carrying over missed tasks when present', () => {
    const proposal = createDemoFallbackCheckIn(
      1,
      [DEMO_ROADMAP[0].tasks[0]],
      DEMO_ROADMAP[0].tasks.slice(1, 4),
      3
    );

    expect(proposal.reviewedWeek).toBe(1);
    expect(proposal.targetWeek).toBe(2);
    expect(proposal.proposedTasks[0].title).toContain('Catch-up:');
    expect(proposal.changesExplanation.some((c) => c.includes('Carried forward 2'))).toBe(true);
  });

  it('creates accelerated check-in when zero tasks were missed', () => {
    const proposal = createDemoFallbackCheckIn(2, DEMO_ROADMAP[1].tasks, [], 2);
    expect(proposal.targetWeek).toBe(3);
    expect(
      proposal.changesExplanation.some((c) => c.includes('All Week 2 tasks were completed'))
    ).toBe(true);
    expect(proposal.proposedTasks.every((t) => t.estimatedHours <= 2)).toBe(true);
  });
});

describe('scrollToTop', () => {
  it('invokes window.scrollTo safely and ignores unsupported errors', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    scrollToTop();
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });

    scrollSpy.mockImplementation(() => {
      throw new Error('Not supported');
    });
    expect(() => scrollToTop()).not.toThrow();
  });
});
