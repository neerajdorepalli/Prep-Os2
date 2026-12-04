import { useEffect, useRef, useState } from 'react';
import { DEMO_STUDENT_PROFILE } from '../data/demoStudent.ts';
import { requestGeneratedCareerPlan, requestWeeklyCheckIn } from '../services/preposApi.ts';
import type {
  CareerPlanState,
  CheckInProposal,
  DailyTask,
  StudentProfile,
  WorkspaceTab,
} from '../types/prepos.ts';
import { buildDemoFallbackPlan, createDemoFallbackCheckIn } from '../utils/demoFallback.ts';
import { scrollToTop } from '../utils/dom.ts';
import {
  applyCheckInPlan,
  extractFriendlyErrorMessage,
  summarizeWeekProgress,
  toggleTaskCompletion,
} from '../utils/planLogic.ts';
import {
  clearAllSavedState,
  createBlankProfile,
  restoreWorkspaceFromStorage,
  saveCareerState,
  saveDraftProfile,
  saveUiState,
} from '../utils/storage.ts';

function isDemoProfile(profile: StudentProfile): boolean {
  return Boolean(
    profile.isDemoStudent ||
    (profile.name?.trim() === DEMO_STUDENT_PROFILE.name &&
      profile.targetRole === DEMO_STUDENT_PROFILE.targetRole)
  );
}

/**
 * Manages PrepOS workspace state, browser storage synchronization, AI plan generation,
 * task completion toggling, and weekly Career Agent check-in workflows.
 */
export function usePrepOSWorkspace() {
  const [initialWorkspace] = useState(() => {
    const restored = restoreWorkspaceFromStorage();
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !restored.careerState && !restored.hasCorruptedData) {
      const demoState = buildDemoFallbackPlan(false);
      return {
        ...restored,
        careerState: demoState,
        draftProfile: demoState.profile,
      };
    }
    return restored;
  });
  const [careerState, setCareerState] = useState<CareerPlanState | null>(
    () => initialWorkspace.careerState
  );
  const [draftProfile, setDraftProfile] = useState<StudentProfile>(
    () => initialWorkspace.draftProfile
  );
  const [corruptedStorageError, setCorruptedStorageError] = useState<string | null>(
    () => initialWorkspace.corruptedMessage
  );

  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(
    () => initialWorkspace.uiState.isEditingProfile
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    () => initialWorkspace.uiState.activeTab
  );
  const [selectedWeek, setSelectedWeek] = useState<number>(
    () => initialWorkspace.uiState.selectedWeek
  );
  const [reviewedWeek, setReviewedWeek] = useState<number>(
    () => initialWorkspace.uiState.reviewedWeek
  );

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const isGeneratingRef = useRef<boolean>(false);

  const [isCheckingIn, setIsCheckingIn] = useState<boolean>(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const isCheckingInRef = useRef<boolean>(false);

  useEffect(() => {
    if (careerState) {
      saveCareerState(careerState);
    }
  }, [careerState]);

  useEffect(() => {
    if (!corruptedStorageError) {
      saveUiState({
        activeTab,
        selectedWeek,
        reviewedWeek,
        isEditingProfile: Boolean(careerState && isEditingProfile),
      });
    }
  }, [activeTab, selectedWeek, reviewedWeek, isEditingProfile, careerState, corruptedStorageError]);

  const applyNewCareerPlan = (nextState: CareerPlanState) => {
    saveCareerState(nextState);
    saveUiState({
      activeTab: 'skill-gap',
      selectedWeek: 1,
      reviewedWeek: 1,
      isEditingProfile: false,
    });
    setCorruptedStorageError(null);
    setCareerState(nextState);
    setSelectedWeek(1);
    setReviewedWeek(1);
    setIsEditingProfile(false);
    setActiveTab('skill-gap');
    scrollToTop();
  };

  const handleDraftChange = (updated: StudentProfile) => {
    setDraftProfile(updated);
    saveDraftProfile(updated);
    setGenerateError(null);
  };

  const handleLoadDemo = () => {
    const demo: StudentProfile = {
      ...DEMO_STUDENT_PROFILE,
      skills: DEMO_STUDENT_PROFILE.skills.map((s) => ({ ...s })),
      targetCompanies: [...DEMO_STUDENT_PROFILE.targetCompanies],
      projectsDone: [...DEMO_STUDENT_PROFILE.projectsDone],
      isDemoStudent: true,
    };
    setDraftProfile(demo);
    saveDraftProfile(demo);
    setGenerateError(null);
  };

  const submitProfileToAI = async (profileToSubmit: StudentProfile) => {
    if (isGeneratingRef.current) return;
    isGeneratingRef.current = true;
    setIsGenerating(true);
    setGenerateError(null);
    saveDraftProfile(profileToSubmit);

    try {
      const data = await requestGeneratedCareerPlan(profileToSubmit);
      applyNewCareerPlan({
        profile: profileToSubmit,
        skillGap: data.skillGap,
        roadmap: data.roadmap,
        projects: data.projects,
        currentWeek: 1,
        pendingCheckIn: null,
        checkInHistory: [],
        isSampleFallback: false,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (isDemoProfile(profileToSubmit)) {
        const fallback = buildDemoFallbackPlan(true);
        fallback.profile = { ...profileToSubmit, isDemoStudent: true };
        applyNewCareerPlan(fallback);
      } else {
        setGenerateError(extractFriendlyErrorMessage(err));
      }
    } finally {
      isGeneratingRef.current = false;
      setIsGenerating(false);
    }
  };

  const handleToggleTask = (weekNumber: number, taskId: string) => {
    setCareerState((prev) => {
      if (!prev) return prev;
      const next: CareerPlanState = {
        ...prev,
        roadmap: toggleTaskCompletion(prev.roadmap, weekNumber, taskId),
      };
      saveCareerState(next);
      return next;
    });
  };

  const handleRunCheckIn = async (weekNum: number, studentNote: string) => {
    if (!careerState || isCheckingInRef.current) return;
    isCheckingInRef.current = true;
    setIsCheckingIn(true);
    setCheckInError(null);

    const reviewedWeekObj = careerState.roadmap.find((w) => w.weekNumber === weekNum);
    const targetWeek = Math.min(4, weekNum + 1);
    const currentNextWeek =
      careerState.roadmap.find((w) => w.weekNumber === targetWeek) ?? careerState.roadmap[0];
    const progress = summarizeWeekProgress(reviewedWeekObj);

    try {
      const data = await requestWeeklyCheckIn({
        profile: careerState.profile,
        reviewedWeek: weekNum,
        doneTasks: progress.doneTasks,
        missedTasks: progress.missedTasks,
        currentNextWeek,
        studentNote,
      });

      setCareerState((prev) => {
        if (!prev) return prev;
        const next: CareerPlanState = {
          ...prev,
          pendingCheckIn: data.proposal,
          isSampleFallback: false,
        };
        saveCareerState(next);
        return next;
      });
    } catch (err) {
      if (careerState.profile.isDemoStudent) {
        const fallbackProposal = createDemoFallbackCheckIn(
          weekNum,
          progress.doneTasks,
          progress.missedTasks,
          careerState.profile.studyHoursPerDay
        );
        setCareerState((prev) => {
          if (!prev) return prev;
          const next: CareerPlanState = {
            ...prev,
            pendingCheckIn: fallbackProposal,
            isSampleFallback: true,
          };
          saveCareerState(next);
          return next;
        });
      } else {
        setCheckInError(extractFriendlyErrorMessage(err));
      }
    } finally {
      isCheckingInRef.current = false;
      setIsCheckingIn(false);
    }
  };

  const commitProposal = (
    proposal: CheckInProposal,
    theme: string,
    goal: string,
    tasks: DailyTask[],
    studentNote: string,
    actionTaken: 'accepted' | 'edited'
  ) => {
    setCareerState((prev) => {
      if (!prev) return prev;
      const reviewedObj = prev.roadmap.find((w) => w.weekNumber === proposal.reviewedWeek);
      const summary = summarizeWeekProgress(reviewedObj);
      const updatedRoadmap = applyCheckInPlan(
        prev.roadmap,
        proposal.targetWeek,
        theme,
        goal,
        tasks
      );

      const next: CareerPlanState = {
        ...prev,
        roadmap: updatedRoadmap,
        currentWeek: proposal.targetWeek,
        pendingCheckIn: null,
        checkInHistory: [
          {
            id: `checkin-${Date.now()}`,
            reviewedWeek: proposal.reviewedWeek,
            targetWeek: proposal.targetWeek,
            doneCount: summary.doneTasks.length,
            missedCount: summary.missedTasks.length,
            studentNote,
            changesExplanation: proposal.changesExplanation,
            actionTaken,
            timestamp: new Date().toISOString(),
          },
          ...prev.checkInHistory,
        ],
      };
      saveCareerState(next);
      return next;
    });
    setSelectedWeek(proposal.targetWeek);
    setReviewedWeek(proposal.targetWeek);
  };

  const discardProposal = () => {
    setCareerState((prev) => {
      if (!prev) return prev;
      const next = { ...prev, pendingCheckIn: null };
      saveCareerState(next);
      return next;
    });
  };

  const handleResetAll = () => {
    clearAllSavedState();
    setCorruptedStorageError(null);
    setCareerState(null);
    setIsEditingProfile(false);
    setGenerateError(null);
    setCheckInError(null);
    setActiveTab('skill-gap');
    setSelectedWeek(1);
    setReviewedWeek(1);
    setDraftProfile(createBlankProfile());
  };

  const selectTabAndScrollTop = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    saveUiState({
      activeTab: tab,
      selectedWeek,
      reviewedWeek,
      isEditingProfile: false,
    });
    scrollToTop();
  };

  const enterEditProfile = () => {
    if (!careerState) return;
    setDraftProfile(careerState.profile);
    saveDraftProfile(careerState.profile);
    setGenerateError(null);
    setIsEditingProfile(true);
    saveUiState({
      activeTab,
      selectedWeek,
      reviewedWeek,
      isEditingProfile: true,
    });
    scrollToTop();
  };

  const returnToActivePlan = () => {
    setGenerateError(null);
    setIsEditingProfile(false);
    saveUiState({
      activeTab,
      selectedWeek,
      reviewedWeek,
      isEditingProfile: false,
    });
    scrollToTop();
  };

  const selectWeek = (weekNum: number) => {
    setSelectedWeek(weekNum);
    saveUiState({
      activeTab,
      selectedWeek: weekNum,
      reviewedWeek,
      isEditingProfile: false,
    });
  };

  const openCheckInForWeek = (weekNum: number) => {
    const nextReviewed = Math.min(3, weekNum);
    setReviewedWeek(nextReviewed);
    setActiveTab('agent');
    saveUiState({
      activeTab: 'agent',
      selectedWeek,
      reviewedWeek: nextReviewed,
      isEditingProfile: false,
    });
    scrollToTop();
  };

  const changeReviewedWeek = (weekNum: number) => {
    setReviewedWeek(weekNum);
    saveUiState({
      activeTab,
      selectedWeek,
      reviewedWeek: weekNum,
      isEditingProfile: false,
    });
  };

  return {
    careerState,
    draftProfile,
    corruptedStorageError,
    isEditingProfile,
    activeTab,
    selectedWeek,
    reviewedWeek,
    isGenerating,
    generateError,
    isCheckingIn,
    checkInError,
    showingOnboarding: !careerState || isEditingProfile,
    dismissGenerateError: () => setGenerateError(null),
    handleDraftChange,
    handleLoadDemo,
    submitProfileToAI,
    handleToggleTask,
    handleRunCheckIn,
    commitProposal,
    discardProposal,
    handleResetAll,
    selectTabAndScrollTop,
    enterEditProfile,
    returnToActivePlan,
    selectWeek,
    openCheckInForWeek,
    changeReviewedWeek,
    setIsEditingProfile,
  };
}
