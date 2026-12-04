import { useState } from 'react';
import { AlertCircle, Bot, Check, Edit3, RotateCcw } from 'lucide-react';
import type {
  CheckInHistoryItem,
  CheckInProposal,
  DailyTask,
  StudentProfile,
  WeekPlan,
} from '../types/prepos.ts';
import { summarizeWeekProgress } from '../utils/planLogic.ts';
import { CheckInHistoryList } from './agent/CheckInHistoryList.tsx';
import { ProposalEditor } from './agent/ProposalEditor.tsx';
import { ProposalPreview } from './agent/ProposalPreview.tsx';
import { WeekSummaryCards } from './agent/WeekSummaryCards.tsx';

interface CareerAgentViewProps {
  profile: StudentProfile;
  roadmap: WeekPlan[];
  reviewedWeek: number;
  onChangeReviewedWeek: (weekNum: number) => void;
  pendingProposal: CheckInProposal | null;
  checkInHistory: CheckInHistoryItem[];
  onRunCheckIn: (reviewedWeek: number, studentNote: string) => void;
  onAcceptProposal: (proposal: CheckInProposal, studentNote: string) => void;
  onSaveEditedProposal: (
    proposal: CheckInProposal,
    editedTheme: string,
    editedGoal: string,
    editedTasks: DailyTask[],
    studentNote: string
  ) => void;
  onDiscardProposal: () => void;
  isCheckingIn: boolean;
  checkInError: string | null;
}

/**
 * Weekly Career Agent view summarizing completed vs. missed tasks, generating adaptive
 * next-week plans, and supporting inline accept/edit review.
 */
export function CareerAgentView({
  profile,
  roadmap,
  reviewedWeek,
  onChangeReviewedWeek,
  pendingProposal,
  checkInHistory,
  onRunCheckIn,
  onAcceptProposal,
  onSaveEditedProposal,
  onDiscardProposal,
  isCheckingIn,
  checkInError,
}: CareerAgentViewProps) {
  const [studentNote, setStudentNote] = useState('');
  const [isEditingProposal, setIsEditingProposal] = useState(false);
  const [draftTheme, setDraftTheme] = useState('');
  const [draftGoal, setDraftGoal] = useState('');
  const [draftTasks, setDraftTasks] = useState<DailyTask[]>([]);

  const weekObj = roadmap.find((w) => w.weekNumber === reviewedWeek) ?? roadmap[0];
  const progress = summarizeWeekProgress(weekObj);
  const targetWeek = Math.min(4, reviewedWeek + 1);

  const startEditingProposal = () => {
    if (!pendingProposal) return;
    setDraftTheme(pendingProposal.proposedTheme);
    setDraftGoal(pendingProposal.proposedGoal);
    setDraftTasks(pendingProposal.proposedTasks.map((t) => ({ ...t })));
    setIsEditingProposal(true);
  };

  const updateDraftTask = (index: number, patch: Partial<DailyTask>) => {
    setDraftTasks((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  };

  const addDraftTask = () => {
    const nextDay = draftTasks.length + 1;
    setDraftTasks((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        day: nextDay,
        dayLabel: `Day ${nextDay}`,
        title: 'Focused practice session',
        focusArea: 'Custom',
        estimatedHours: Math.min(profile.studyHoursPerDay, 1.5),
        deliverable: 'Completed task deliverable',
        completed: false,
      },
    ]);
  };

  const removeDraftTask = (index: number) => {
    setDraftTasks((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <section aria-labelledby="agent-heading" className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
              <Bot className="h-4 w-4" aria-hidden="true" />
              <span>Career Agent · Saved automatically in browser storage</span>
            </div>
            <h1 id="agent-heading" className="text-xl sm:text-2xl font-bold text-slate-900">
              Weekly Check-In & Re-Planner
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="review-week-select" className="text-xs font-medium text-slate-600">
              Reviewing:
            </label>
            <select
              id="review-week-select"
              value={reviewedWeek}
              onChange={(e) => onChangeReviewedWeek(Number(e.target.value))}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {roadmap.slice(0, 3).map((w) => (
                <option key={w.weekNumber} value={w.weekNumber}>
                  Week {w.weekNumber} ({summarizeWeekProgress(w).completed}/{w.tasks.length} done)
                </option>
              ))}
            </select>
          </div>
        </div>

        <WeekSummaryCards
          reviewedWeek={reviewedWeek}
          doneTasks={progress.doneTasks}
          missedTasks={progress.missedTasks}
        />

        <div className="space-y-3 pt-2">
          <label htmlFor="checkin-note" className="block text-sm font-medium text-slate-900">
            Weekly reflection note <span className="text-slate-500 font-normal">(optional)</span>
          </label>
          <textarea
            id="checkin-note"
            rows={2}
            value={studentNote}
            onChange={(e) => setStudentNote(e.target.value)}
            placeholder="e.g. College mid-sems took extra time on Thursday, struggled with tree recursion, want more SQL practice."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />

          {checkInError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm text-red-800">{checkInError}</p>
              </div>
              <button
                type="button"
                onClick={() => onRunCheckIn(reviewedWeek, studentNote)}
                disabled={isCheckingIn}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div aria-live="polite" className="sr-only">
            {isCheckingIn ? `Re-planning Week ${targetWeek} based on your progress.` : ''}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              Agent will adapt Week {targetWeek} to fit your {profile.studyHoursPerDay} hr/day
              schedule.
            </p>
            <button
              type="button"
              onClick={() => {
                setIsEditingProposal(false);
                onRunCheckIn(reviewedWeek, studentNote);
              }}
              disabled={isCheckingIn}
              aria-busy={isCheckingIn}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Bot className="h-4 w-4" aria-hidden="true" />
              <span>
                {isCheckingIn
                  ? `Re-planning Week ${targetWeek}...`
                  : `Run Weekly Check-In & Re-Plan Week ${targetWeek}`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {pendingProposal && (
        <div
          aria-labelledby="proposal-heading"
          className="bg-white border border-blue-200 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-semibold text-blue-700">
                Proposed Week {pendingProposal.targetWeek} Re-Plan
              </p>
              <h2
                id="proposal-heading"
                className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5"
              >
                {pendingProposal.proposedTheme}
              </h2>
            </div>

            {!isEditingProposal && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={startEditingProposal}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  <span>Edit Plan</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAcceptProposal(pendingProposal, studentNote)}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Accept Plan</span>
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">What changed & why</h3>
            <p className="text-sm text-slate-800">{pendingProposal.summary}</p>
            <ul className="space-y-1.5 text-sm text-slate-600 pt-1">
              {pendingProposal.changesExplanation.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-xs text-blue-700 pt-0.5 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          {!isEditingProposal ? (
            <ProposalPreview proposal={pendingProposal} onDiscard={onDiscardProposal} />
          ) : (
            <ProposalEditor
              targetWeek={pendingProposal.targetWeek}
              draftTheme={draftTheme}
              draftGoal={draftGoal}
              draftTasks={draftTasks}
              onChangeTheme={setDraftTheme}
              onChangeGoal={setDraftGoal}
              onUpdateTask={updateDraftTask}
              onAddTask={addDraftTask}
              onRemoveTask={removeDraftTask}
              onCancel={() => setIsEditingProposal(false)}
              onSave={() => {
                onSaveEditedProposal(
                  pendingProposal,
                  draftTheme,
                  draftGoal,
                  draftTasks,
                  studentNote
                );
                setIsEditingProposal(false);
              }}
            />
          )}
        </div>
      )}

      <CheckInHistoryList history={checkInHistory} />
    </section>
  );
}
