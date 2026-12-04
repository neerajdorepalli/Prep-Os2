import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../../data/demoStudent.ts';
import { expectNoA11yViolations } from '../../test/a11y.ts';
import { createDemoFallbackCheckIn } from '../../utils/demoFallback.ts';
import { AppErrorBoundary } from '../AppErrorBoundary.tsx';
import { CareerAgentView } from '../CareerAgentView.tsx';
import { ProjectsView } from '../ProjectsView.tsx';
import { RoadmapView } from '../RoadmapView.tsx';
import { SkillGapView } from '../SkillGapView.tsx';
import { TopNav } from '../TopNav.tsx';
import { SampleFallbackBanner, WorkspaceErrorBanner } from '../WorkspaceAlerts.tsx';

describe('Workspace Views & Accessibility', () => {
  it('TopNav renders desktop and mobile navigation cleanly and passes axe', async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();
    const onPrimaryAction = vi.fn();
    const onBrandClick = vi.fn();

    const { container, rerender } = render(
      <TopNav
        hasPlan={true}
        activeTab="roadmap"
        onSelectTab={onSelectTab}
        onPrimaryAction={onPrimaryAction}
        onBrandClick={onBrandClick}
        isEditingProfile={false}
      />
    );

    await expectNoA11yViolations(container);

    await user.click(screen.getByRole('button', { name: 'PrepOS' }));
    expect(onBrandClick).toHaveBeenCalledTimes(1);

    const desktopNav = screen.getByRole('navigation', { name: 'Workspace sections' });
    const projectsBtn = Array.from(desktopNav.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Projects')
    )!;
    await user.click(projectsBtn);
    expect(onSelectTab).toHaveBeenCalledWith('projects');

    const mobileNav = screen.getByRole('navigation', { name: 'Mobile workspace navigation' });
    const mobileAgentBtn = Array.from(mobileNav.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Agent')
    )!;
    await user.click(mobileAgentBtn);
    expect(onSelectTab).toHaveBeenCalledWith('agent');

    await user.click(screen.getByRole('button', { name: 'Edit Profile' }));
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);

    rerender(
      <TopNav
        hasPlan={true}
        activeTab="skill-gap"
        onSelectTab={onSelectTab}
        onPrimaryAction={onPrimaryAction}
        onBrandClick={onBrandClick}
        isEditingProfile={true}
      />
    );
    expect(screen.getByRole('button', { name: /back to plan/i })).toBeInTheDocument();

    rerender(
      <TopNav
        hasPlan={false}
        activeTab="skill-gap"
        onSelectTab={onSelectTab}
        onPrimaryAction={onPrimaryAction}
        onBrandClick={onBrandClick}
        isEditingProfile={false}
      />
    );
    expect(screen.getByRole('button', { name: /load demo student/i })).toBeInTheDocument();
  });

  it('SkillGapView renders strengths, gaps, priorities, empty fallbacks, and passes axe', async () => {
    const user = userEvent.setup();
    const onGoToRoadmap = vi.fn();

    const { container, rerender } = render(
      <SkillGapView
        profile={DEMO_STUDENT_PROFILE}
        analysis={DEMO_SKILL_GAP}
        onGoToRoadmap={onGoToRoadmap}
      />
    );

    await expectNoA11yViolations(container);
    expect(screen.getByText(/Skill Gap for Software Development Engineer/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /open 4-week plan/i }));
    expect(onGoToRoadmap).toHaveBeenCalledTimes(1);

    rerender(
      <SkillGapView
        profile={DEMO_STUDENT_PROFILE}
        analysis={{ summary: 'Baseline', strengths: [], gaps: [], priorities: [] }}
        onGoToRoadmap={onGoToRoadmap}
      />
    );
    expect(screen.getByText(/No baseline strengths were highlighted yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No major skill gaps detected/i)).toBeInTheDocument();
  });

  it('RoadmapView supports keyboard tab navigation, task ticking, and passes axe', async () => {
    const user = userEvent.setup();
    const onSelectWeek = vi.fn();
    const onToggleTask = vi.fn();
    const onOpenCheckIn = vi.fn();

    const roadmapWithCompleted = DEMO_ROADMAP.map((week, idx) =>
      idx === 0
        ? {
            ...week,
            tasks: week.tasks.map((t, tIdx) => (tIdx === 1 ? { ...t, completed: true } : t)),
          }
        : week
    );

    const { container, rerender } = render(
      <RoadmapView
        profile={DEMO_STUDENT_PROFILE}
        roadmap={roadmapWithCompleted}
        selectedWeek={1}
        onSelectWeek={onSelectWeek}
        onToggleTask={onToggleTask}
        onOpenCheckIn={onOpenCheckIn}
      />
    );

    await expectNoA11yViolations(container);
    expect(screen.getByText('Done')).toBeInTheDocument();

    const week1Tab = screen.getByRole('tab', { name: /Week 1/i });
    week1Tab.focus();
    await user.keyboard('{ArrowRight}');
    expect(onSelectWeek).toHaveBeenCalledWith(2);

    await user.keyboard('{End}');
    expect(onSelectWeek).toHaveBeenCalledWith(4);

    await user.keyboard('{Home}');
    expect(onSelectWeek).toHaveBeenCalledWith(1);

    await user.keyboard('{ArrowLeft}');
    expect(onSelectWeek).toHaveBeenCalledWith(4);

    const firstTask = screen.getByRole('checkbox', {
      name: /Two Pointers & Sliding Window Drill/i,
    });
    await user.click(firstTask);
    expect(onToggleTask).toHaveBeenCalledWith(1, 'w1-d1');

    await user.click(screen.getByRole('button', { name: /Check in on Week 1/i }));
    expect(onOpenCheckIn).toHaveBeenCalledWith(1);

    rerender(
      <RoadmapView
        profile={DEMO_STUDENT_PROFILE}
        roadmap={[]}
        selectedWeek={1}
        onSelectWeek={onSelectWeek}
        onToggleTask={onToggleTask}
        onOpenCheckIn={onOpenCheckIn}
      />
    );
    expect(screen.getByText(/No 4-week roadmap generated yet/i)).toBeInTheDocument();
  });

  it('ProjectsView toggles README outlines, copies to clipboard, and passes axe', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const { container, rerender } = render(
      <ProjectsView profile={DEMO_STUDENT_PROFILE} projects={DEMO_PROJECTS} />
    );

    await expectNoA11yViolations(container);

    await user.click(screen.getByRole('button', { name: /copy readme/i }));
    expect(writeText).toHaveBeenCalledWith(DEMO_PROJECTS[0].readmeOutline);
    expect(await screen.findByText('Copied')).toBeInTheDocument();

    const showButtons = screen.getAllByRole('button', { name: /show readme outline/i });
    await user.click(showButtons[0]);
    expect(screen.getAllByRole('button', { name: /hide readme outline/i })).toHaveLength(2);

    writeText.mockRejectedValueOnce(new Error('Clipboard unavailable'));
    await user.click(screen.getByRole('button', { name: /copy readme/i }));
    await user.click(screen.getAllByRole('button', { name: /hide readme outline/i })[0]);
    expect(screen.getAllByRole('button', { name: /hide readme outline/i })).toHaveLength(1);

    rerender(<ProjectsView profile={DEMO_STUDENT_PROFILE} projects={[]} />);
    expect(screen.getByRole('heading', { name: /3 Gap-Closing Projects/i })).toBeInTheDocument();
  });

  it('CareerAgentView supports check-in trigger, accept, inline edit, discard, and passes axe', async () => {
    const user = userEvent.setup();
    const proposal = createDemoFallbackCheckIn(
      1,
      [DEMO_ROADMAP[0].tasks[0]],
      DEMO_ROADMAP[0].tasks.slice(1),
      3
    );

    const onRunCheckIn = vi.fn();
    const onAcceptProposal = vi.fn();
    const onSaveEditedProposal = vi.fn();
    const onDiscardProposal = vi.fn();

    const { container } = render(
      <CareerAgentView
        profile={DEMO_STUDENT_PROFILE}
        roadmap={DEMO_ROADMAP}
        reviewedWeek={1}
        onChangeReviewedWeek={vi.fn()}
        pendingProposal={proposal}
        checkInHistory={[
          {
            id: 'h-1',
            reviewedWeek: 1,
            targetWeek: 2,
            doneCount: 4,
            missedCount: 3,
            studentNote: 'Busy week',
            changesExplanation: ['Rebalanced graph tasks'],
            actionTaken: 'accepted',
            timestamp: '2026-12-03T00:00:00.000Z',
          },
        ]}
        onRunCheckIn={onRunCheckIn}
        onAcceptProposal={onAcceptProposal}
        onSaveEditedProposal={onSaveEditedProposal}
        onDiscardProposal={onDiscardProposal}
        isCheckingIn={false}
        checkInError={null}
      />
    );

    await expectNoA11yViolations(container);

    await user.type(screen.getByLabelText(/weekly reflection note/i), 'Need extra SQL');
    await user.click(screen.getByRole('button', { name: /accept plan/i }));
    expect(onAcceptProposal).toHaveBeenCalledWith(proposal, 'Need extra SQL');

    // Open inline editor, cancel once, then re-open to edit fields, add/remove tasks, and save
    await user.click(screen.getByRole('button', { name: /edit plan/i }));
    await user.click(screen.getByRole('button', { name: /cancel edit/i }));
    expect(screen.getByRole('button', { name: /accept plan/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit plan/i }));
    const themeInput = screen.getByLabelText(/week 2 theme/i);
    await user.clear(themeInput);
    await user.type(themeInput, 'Custom Week 2 Theme');
    const goalInput = screen.getByLabelText(/week goal/i);
    await user.clear(goalInput);
    await user.type(goalInput, 'Master graphs and SQL');

    const task1Title = screen.getByLabelText(/task 1 title/i);
    await user.clear(task1Title);
    await user.type(task1Title, 'BFS & DFS Practice');

    const task1Focus = screen.getByLabelText(/task 1 focus area/i);
    await user.clear(task1Focus);
    await user.type(task1Focus, 'Graphs');

    const task1Hours = screen.getByLabelText(/task 1 hours/i);
    await user.clear(task1Hours);
    await user.type(task1Hours, '2');

    const task1Deliverable = screen.getByLabelText(/task 1 deliverable/i);
    await user.clear(task1Deliverable);
    await user.type(task1Deliverable, '4 graph problems solved');

    await user.click(screen.getByRole('button', { name: /add task/i }));
    const removeButtons = screen.getAllByRole('button', { name: /^remove /i });
    await user.click(removeButtons[removeButtons.length - 1]);
    await user.click(screen.getByRole('button', { name: /save edited plan/i }));

    expect(onSaveEditedProposal).toHaveBeenCalledTimes(1);
    expect(onSaveEditedProposal.mock.calls[0][1]).toBe('Custom Week 2 Theme');
    expect(onSaveEditedProposal.mock.calls[0][2]).toBe('Master graphs and SQL');
    expect(onSaveEditedProposal.mock.calls[0][3][0].title).toBe('BFS & DFS Practice');
    expect(onSaveEditedProposal.mock.calls[0][3][0].focusArea).toBe('Graphs');
    expect(onSaveEditedProposal.mock.calls[0][3][0].deliverable).toBe('4 graph problems solved');

    await user.click(screen.getByRole('button', { name: /discard/i }));
    expect(onDiscardProposal).toHaveBeenCalledTimes(1);
  }, 15000);

  it('WorkspaceAlerts render retry, error alerts, and dismissible error actions cleanly', async () => {
    const user = userEvent.setup();
    const onRetryLiveAI = vi.fn();
    const onDismiss = vi.fn();

    render(
      <div>
        <SampleFallbackBanner isRetrying={true} onRetryLiveAI={onRetryLiveAI} />
        <WorkspaceErrorBanner message="Rate limit exceeded" onDismiss={onDismiss} />
      </div>
    );

    expect(screen.getByRole('button', { name: /retrying/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('CareerAgentView renders error alerts, Retry click, and Reviewing selector cleanly', async () => {
    const user = userEvent.setup();
    const onRunCheckIn = vi.fn();
    const onChangeReviewedWeek = vi.fn();

    const { container } = render(
      <CareerAgentView
        profile={DEMO_STUDENT_PROFILE}
        roadmap={DEMO_ROADMAP}
        reviewedWeek={1}
        onChangeReviewedWeek={onChangeReviewedWeek}
        pendingProposal={null}
        checkInHistory={[]}
        onRunCheckIn={onRunCheckIn}
        onAcceptProposal={vi.fn()}
        onSaveEditedProposal={vi.fn()}
        onDiscardProposal={vi.fn()}
        isCheckingIn={false}
        checkInError="Career Agent could not connect right now."
      />
    );

    await expectNoA11yViolations(container);
    expect(screen.getByRole('alert')).toHaveTextContent(/Career Agent could not connect/i);

    await user.click(screen.getByRole('button', { name: /^Retry$/i }));
    expect(onRunCheckIn).toHaveBeenCalledWith(1, '');

    await user.selectOptions(screen.getByLabelText(/Reviewing:/i), '2');
    expect(onChangeReviewedWeek).toHaveBeenCalledWith(2);

    const allDoneRoadmap = DEMO_ROADMAP.map((week, idx) =>
      idx === 0 ? { ...week, tasks: week.tasks.map((t) => ({ ...t, completed: true })) } : week
    );

    render(
      <CareerAgentView
        profile={DEMO_STUDENT_PROFILE}
        roadmap={allDoneRoadmap}
        reviewedWeek={99}
        onChangeReviewedWeek={onChangeReviewedWeek}
        pendingProposal={null}
        checkInHistory={[]}
        onRunCheckIn={onRunCheckIn}
        onAcceptProposal={vi.fn()}
        onSaveEditedProposal={vi.fn()}
        onDiscardProposal={vi.fn()}
        isCheckingIn={true}
        checkInError={null}
      />
    );
    expect(screen.getByText(/All tasks completed!/i)).toBeInTheDocument();
  });

  it('AppErrorBoundary catches render failures and resets saved workspace', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const Boom = () => {
      throw new Error('Render crash');
    };

    const { unmount } = render(
      <AppErrorBoundary onReset={onReset}>
        <Boom />
      </AppErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/could not restore saved workspace/i);
    await user.click(screen.getByRole('button', { name: /reset saved data/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
    unmount();

    const reloadSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, reload: reloadSpy },
      configurable: true,
    });

    render(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>
    );
    await user.click(screen.getByRole('button', { name: /reset saved data/i }));
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    Object.defineProperty(window, 'location', {
      value: originalLocation,
      configurable: true,
    });
    consoleSpy.mockRestore();
  });
});
