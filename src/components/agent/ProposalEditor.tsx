import { Check, Plus, Trash2 } from 'lucide-react';
import type { DailyTask } from '../../types/prepos.ts';

interface ProposalEditorProps {
  targetWeek: number;
  draftTheme: string;
  draftGoal: string;
  draftTasks: DailyTask[];
  onChangeTheme: (value: string) => void;
  onChangeGoal: (value: string) => void;
  onUpdateTask: (index: number, patch: Partial<DailyTask>) => void;
  onAddTask: () => void;
  onRemoveTask: (index: number) => void;
  onCancel: () => void;
  onSave: () => void;
}

/**
 * Inline editor allowing students to adjust the proposed week theme, goal, and daily tasks
 * before committing them to their roadmap.
 */
export function ProposalEditor({
  targetWeek,
  draftTheme,
  draftGoal,
  draftTasks,
  onChangeTheme,
  onChangeGoal,
  onUpdateTask,
  onAddTask,
  onRemoveTask,
  onCancel,
  onSave,
}: ProposalEditorProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="edit-theme" className="block text-xs font-medium text-slate-700 mb-1">
            Week {targetWeek} Theme
          </label>
          <input
            id="edit-theme"
            type="text"
            value={draftTheme}
            onChange={(e) => onChangeTheme(e.target.value)}
            className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
        <div>
          <label htmlFor="edit-goal" className="block text-xs font-medium text-slate-700 mb-1">
            Week Goal
          </label>
          <input
            id="edit-goal"
            type="text"
            value={draftGoal}
            onChange={(e) => onChangeGoal(e.target.value)}
            className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div className="space-y-3">
        {draftTasks.map((t, idx) => (
          <div
            key={t.id}
            className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/60"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-700">{t.dayLabel}</span>
              {draftTasks.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveTask(idx)}
                  aria-label={`Remove ${t.title}`}
                  className="p-1.5 text-slate-500 hover:text-red-700 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                aria-label={`Task ${idx + 1} title`}
                value={t.title}
                onChange={(e) => onUpdateTask(idx, { title: e.target.value })}
                className="sm:col-span-7 min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <input
                type="text"
                aria-label={`Task ${idx + 1} focus area`}
                value={t.focusArea}
                onChange={(e) => onUpdateTask(idx, { focusArea: e.target.value })}
                className="sm:col-span-3 min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <input
                type="number"
                step={0.5}
                min={0.5}
                max={12}
                aria-label={`Task ${idx + 1} hours`}
                value={t.estimatedHours}
                onChange={(e) => onUpdateTask(idx, { estimatedHours: Number(e.target.value) || 1 })}
                className="sm:col-span-2 min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <input
              type="text"
              aria-label={`Task ${idx + 1} deliverable`}
              value={t.deliverable}
              onChange={(e) => onUpdateTask(idx, { deliverable: e.target.value })}
              placeholder="Deliverable"
              className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onAddTask}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Task</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Cancel Edit
          </button>
          <button
            type="button"
            onClick={onSave}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Save Edited Plan</span>
          </button>
        </div>
      </div>
    </div>
  );
}
