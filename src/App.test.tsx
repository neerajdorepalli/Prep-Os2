import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from './data/demoStudent.ts';
import { expectNoA11yViolations } from './test/a11y.ts';
import { CAREER_STATE_KEY } from './utils/storage.ts';

describe('PrepOS App end-to-end integration flows (mocked API)', () => {
  it('loads demo student, generates plan, ticks tasks, visits projects, accepts and edits weekly check-ins', async () => {
    const user = userEvent.setup();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/prepos/generate')) {
        return new Response(
          JSON.stringify({
            skillGap: DEMO_SKILL_GAP,
            roadmap: DEMO_ROADMAP,
            projects: DEMO_PROJECTS,
            modelUsed: 'gemini-4-hydrogen',
          }),
          { status: 200 }
        );
      }

      if (url.includes('/api/prepos/checkin')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { reviewedWeek?: number };
        const revWeek = body.reviewedWeek ?? 1;
        const tgtWeek = Math.min(4, revWeek + 1);
        return new Response(
          JSON.stringify({
            proposal: {
              reviewedWeek: revWeek,
              targetWeek: tgtWeek,
              summary: `Adjusted Week ${tgtWeek} to recover missed tasks.`,
              changesExplanation: [`Moved graph BFS to Week ${tgtWeek}`],
              proposedTheme: `Adapted Week ${tgtWeek}`,
              proposedGoal: 'Finish graph BFS and SQL lab',
              proposedTasks: DEMO_ROADMAP[tgtWeek - 1].tasks,
              createdAt: '2026-12-03T00:00:00.000Z',
              status: 'pending',
            },
            modelUsed: 'gemini-4-hydrogen',
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    });

    const { container } = render(<App />);

    // 1. Load Demo Student and submit onboarding
    await screen.findByRole('heading', { name: 'Student Profile' });
    await user.click(screen.getAllByRole('button', { name: /load demo student/i })[0]);
    expect(screen.getByText('Demo profile loaded')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /build my prepos plan/i }));

    // 2. Skill Gap view rendered
    expect(
      await screen.findByRole('heading', { name: /Skill Gap for Software Development Engineer/i })
    ).toBeInTheDocument();
    await expectNoA11yViolations(container);

    // 3. Navigate to 4-Week Plan and tick off a task
    await user.click(screen.getByRole('button', { name: /open 4-week plan/i }));
    const taskCheckbox = await screen.findByRole('checkbox', {
      name: /Two Pointers & Sliding Window Drill/i,
    });
    await user.click(taskCheckbox);
    expect(taskCheckbox).toHaveAttribute('aria-checked', 'true');
    expect(window.localStorage.getItem(CAREER_STATE_KEY)).toContain('"completed":true');

    // 4. Visit Projects view and verify README toggle
    const desktopNav = screen.getByRole('navigation', { name: 'Workspace sections' });
    await user.click(
      Array.from(desktopNav.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Projects')
      )!
    );
    expect(
      await screen.findByRole('heading', { name: /3 Gap-Closing Projects/i })
    ).toBeInTheDocument();

    // 5. Open Career Agent, run check-in, and accept proposal
    await user.click(
      Array.from(desktopNav.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Career Agent')
      )!
    );
    await user.click(
      await screen.findByRole('button', { name: /Run Weekly Check-In & Re-Plan Week 2/i })
    );

    expect(await screen.findByText('Adapted Week 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Accept Plan/i }));

    expect(screen.getByText(/Week 1 → Week 2 \(accepted\)/i)).toBeInTheDocument();

    // 6. Run another check-in and save edited plan
    await user.click(screen.getByRole('button', { name: /Run Weekly Check-In & Re-Plan Week 3/i }));
    await user.click(await screen.findByRole('button', { name: /Edit Plan/i }));

    const themeInput = screen.getByLabelText(/Week 3 Theme/i);
    await user.clear(themeInput);
    await user.type(themeInput, 'Edited Week 3 Plan');
    await user.click(screen.getByRole('button', { name: /Save Edited Plan/i }));

    expect(screen.getByText(/Week 2 → Week 3 \(edited\)/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalled();
  }, 15000);

  it('shows sample fallback banner ONLY for demo student on AI failure and preserves errors for custom students', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'AI service unavailable' }), { status: 503 })
    );

    render(<App />);

    // Custom student should NOT get sample fallback — should see error alert cleanly
    await user.type(await screen.findByLabelText(/target role/i), 'Backend Engineer');
    await user.click(screen.getByRole('button', { name: '+ Atlassian' }));
    await user.click(screen.getByRole('button', { name: /build my prepos plan/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('AI service unavailable');
    expect(screen.queryByText(/Sample result \(AI unavailable\)/i)).not.toBeInTheDocument();

    // Demo student SHOULD get sample fallback banner
    await user.click(screen.getAllByRole('button', { name: /load demo student/i })[0]);
    await user.click(screen.getByRole('button', { name: /build my prepos plan/i }));

    expect(await screen.findByText(/Sample result \(AI unavailable\)/i)).toBeInTheDocument();
    expect(
      await screen.findByText(new RegExp(DEMO_STUDENT_PROFILE.targetCompanies.join(' · ')))
    ).toBeInTheDocument();
  });

  it('detects corrupted localStorage data and recovers via Reset button', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(CAREER_STATE_KEY, '{corrupt-json');

    render(<App />);
    expect(await screen.findByText(/Saved data could not be restored/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => {
      expect(screen.queryByText(/Saved data could not be restored/i)).not.toBeInTheDocument();
    });
    expect(window.localStorage.getItem(CAREER_STATE_KEY)).toBeNull();
  });

  it('supports ?autostart=1, Edit Profile navigation, brand navigation, and workspace reset', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/?autostart=1');

    render(<App />);
    expect(
      await screen.findByRole('heading', { name: /Skill Gap for Software Development Engineer/i })
    ).toBeInTheDocument();

    // Enter Edit Profile and return to current plan via TopNav "Back to Plan"
    await user.click(screen.getByRole('button', { name: 'Edit Profile' }));
    expect(await screen.findByRole('heading', { name: 'Student Profile' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back to Plan' }));
    expect(
      await screen.findByRole('heading', { name: /Skill Gap for Software Development Engineer/i })
    ).toBeInTheDocument();

    // Navigate to Roadmap -> switch week -> Check in on Week 2 -> Career Agent
    await user.click(screen.getByRole('button', { name: /open 4-week plan/i }));
    await user.click(await screen.findByRole('tab', { name: /Week 2/i }));
    await user.click(screen.getByRole('button', { name: /Check in on Week 2/i }));
    expect(
      await screen.findByRole('heading', { name: /Weekly Check-In & Re-Planner/i })
    ).toBeInTheDocument();

    // Brand click navigates back to Skill Gap view
    await user.click(screen.getByRole('button', { name: 'PrepOS' }));
    expect(
      await screen.findByRole('heading', { name: /Skill Gap for Software Development Engineer/i })
    ).toBeInTheDocument();

    // Reset entire workspace
    await user.click(screen.getByRole('button', { name: /Reset profile & clear local progress/i }));
    expect(await screen.findByRole('heading', { name: 'Student Profile' })).toBeInTheDocument();
    expect(window.localStorage.getItem(CAREER_STATE_KEY)).toBeNull();

    window.history.replaceState({}, '', '/');
  });

  it('handles weekly check-in API failure cleanly for custom and demo students', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Check-in AI busy' }), { status: 503 })
    );

    // Seed custom student plan in localStorage
    const customState = {
      profile: { ...DEMO_STUDENT_PROFILE, name: 'Custom Student', isDemoStudent: false },
      skillGap: DEMO_SKILL_GAP,
      roadmap: DEMO_ROADMAP,
      projects: DEMO_PROJECTS,
      currentWeek: 1,
      pendingCheckIn: null,
      checkInHistory: [],
      isSampleFallback: false,
      generatedAt: '2026-12-03T00:00:00.000Z',
    };
    window.localStorage.setItem(CAREER_STATE_KEY, JSON.stringify(customState));

    const { unmount } = render(<App />);
    const desktopNav = screen.getByRole('navigation', { name: 'Workspace sections' });
    await user.click(
      Array.from(desktopNav.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Career Agent')
      )!
    );
    await user.click(
      await screen.findByRole('button', { name: /Run Weekly Check-In & Re-Plan Week 2/i })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Check-in AI busy');
    unmount();

    // Now seed demo student plan and verify fallback proposal + Retry Live AI button
    const demoState = {
      ...customState,
      profile: DEMO_STUDENT_PROFILE,
      isSampleFallback: true,
    };
    window.localStorage.setItem(CAREER_STATE_KEY, JSON.stringify(demoState));
    render(<App />);

    await user.click(screen.getByRole('button', { name: /retry live ai/i }));
    expect(await screen.findByText(/Sample result \(AI unavailable\)/i)).toBeInTheDocument();

    const desktopNav2 = screen.getByRole('navigation', { name: 'Workspace sections' });
    await user.click(
      Array.from(desktopNav2.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Career Agent')
      )!
    );
    await user.click(
      await screen.findByRole('button', { name: /Run Weekly Check-In & Re-Plan Week 2/i })
    );
    expect(await screen.findByRole('button', { name: /Accept Plan/i })).toBeInTheDocument();
  }, 15000);
});
