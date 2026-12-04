import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { TopNav } from './components/TopNav.tsx';
import {
  CorruptedStorageBanner,
  SampleFallbackBanner,
  WorkspaceErrorBanner,
} from './components/WorkspaceAlerts.tsx';
import { usePrepOSWorkspace } from './hooks/usePrepOSWorkspace.ts';

const OnboardingView = lazy(() =>
  import('./components/OnboardingView.tsx').then((m) => ({ default: m.OnboardingView }))
);
const SkillGapView = lazy(() =>
  import('./components/SkillGapView.tsx').then((m) => ({ default: m.SkillGapView }))
);
const RoadmapView = lazy(() =>
  import('./components/RoadmapView.tsx').then((m) => ({ default: m.RoadmapView }))
);
const ProjectsView = lazy(() =>
  import('./components/ProjectsView.tsx').then((m) => ({ default: m.ProjectsView }))
);
const CareerAgentView = lazy(() =>
  import('./components/CareerAgentView.tsx').then((m) => ({ default: m.CareerAgentView }))
);

function WorkspaceViewFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-6xl px-4 sm:px-6 my-6 bg-white border border-slate-200 rounded-2xl p-8 flex items-center justify-center gap-2.5 text-sm text-slate-600"
    >
      <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
      <span>Loading view...</span>
    </div>
  );
}

/**
 * Root PrepOS application orchestrating onboarding and the four CareerOS workspace tabs.
 */
export default function App() {
  const ws = usePrepOSWorkspace();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        hasPlan={Boolean(ws.careerState)}
        activeTab={ws.activeTab}
        onSelectTab={ws.selectTabAndScrollTop}
        isEditingProfile={ws.isEditingProfile}
        onBrandClick={() => {
          if (ws.careerState) {
            ws.dismissGenerateError();
            ws.setIsEditingProfile(false);
            ws.selectTabAndScrollTop('skill-gap');
          }
        }}
        onPrimaryAction={() => {
          if (ws.careerState && !ws.isEditingProfile) {
            ws.enterEditProfile();
          } else if (ws.careerState && ws.isEditingProfile) {
            ws.returnToActivePlan();
          } else {
            ws.handleLoadDemo();
          }
        }}
      />

      {ws.corruptedStorageError && (
        <CorruptedStorageBanner message={ws.corruptedStorageError} onReset={ws.handleResetAll} />
      )}

      {ws.showingOnboarding ? (
        <Suspense fallback={<WorkspaceViewFallback />}>
          <OnboardingView
            profile={ws.draftProfile}
            onChangeProfile={ws.handleDraftChange}
            onLoadDemo={ws.handleLoadDemo}
            onSubmit={ws.submitProfileToAI}
            isSubmitting={ws.isGenerating}
            errorMessage={ws.generateError}
            onRetry={() => ws.submitProfileToAI(ws.draftProfile)}
            hasExistingPlan={Boolean(ws.careerState)}
            onCancelEdit={ws.returnToActivePlan}
          />
        </Suspense>
      ) : (
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-6 pb-24 md:pb-12 space-y-6">
          {ws.careerState?.isSampleFallback && (
            <SampleFallbackBanner
              isRetrying={ws.isGenerating}
              onRetryLiveAI={() => {
                if (ws.careerState) {
                  void ws.submitProfileToAI(ws.careerState.profile);
                }
              }}
            />
          )}

          {ws.generateError && (
            <WorkspaceErrorBanner message={ws.generateError} onDismiss={ws.dismissGenerateError} />
          )}

          <Suspense fallback={<WorkspaceViewFallback />}>
            {ws.careerState && ws.activeTab === 'skill-gap' && (
              <SkillGapView
                profile={ws.careerState.profile}
                analysis={ws.careerState.skillGap}
                onGoToRoadmap={() => ws.selectTabAndScrollTop('roadmap')}
              />
            )}

            {ws.careerState && ws.activeTab === 'roadmap' && (
              <RoadmapView
                profile={ws.careerState.profile}
                roadmap={ws.careerState.roadmap}
                selectedWeek={ws.selectedWeek}
                onSelectWeek={ws.selectWeek}
                onToggleTask={ws.handleToggleTask}
                onOpenCheckIn={ws.openCheckInForWeek}
              />
            )}

            {ws.careerState && ws.activeTab === 'projects' && (
              <ProjectsView profile={ws.careerState.profile} projects={ws.careerState.projects} />
            )}

            {ws.careerState && ws.activeTab === 'agent' && (
              <CareerAgentView
                profile={ws.careerState.profile}
                roadmap={ws.careerState.roadmap}
                reviewedWeek={ws.reviewedWeek}
                onChangeReviewedWeek={ws.changeReviewedWeek}
                pendingProposal={ws.careerState.pendingCheckIn}
                checkInHistory={ws.careerState.checkInHistory}
                onRunCheckIn={ws.handleRunCheckIn}
                onAcceptProposal={(proposal, note) =>
                  ws.commitProposal(
                    proposal,
                    proposal.proposedTheme,
                    proposal.proposedGoal,
                    proposal.proposedTasks,
                    note,
                    'accepted'
                  )
                }
                onSaveEditedProposal={(proposal, theme, goal, tasks, note) =>
                  ws.commitProposal(proposal, theme, goal, tasks, note, 'edited')
                }
                onDiscardProposal={ws.discardProposal}
                isCheckingIn={ws.isCheckingIn}
                checkInError={ws.checkInError}
              />
            )}
          </Suspense>

          <footer className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <span>PrepOS — Your AI placement companion · Progress saved in browser storage</span>
            <button
              type="button"
              onClick={ws.handleResetAll}
              className="text-left sm:text-right font-medium text-slate-700 hover:text-red-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded"
            >
              Reset profile & clear local progress
            </button>
          </footer>
        </main>
      )}
    </div>
  );
}
