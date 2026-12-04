import { CheckCircle2, XCircle } from 'lucide-react';
import type { DailyTask } from '../../types/prepos.ts';

interface WeekSummaryCardsProps {
  reviewedWeek: number;
  doneTasks: DailyTask[];
  missedTasks: DailyTask[];
}

/**
 * Displays completed vs. missed/pending tasks for the selected review week.
 */
export function WeekSummaryCards({ reviewedWeek, doneTasks, missedTasks }: WeekSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
      <div className="rounded-xl bg-slate-50 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span>Done in Week {reviewedWeek}</span>
          </span>
          <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
            {doneTasks.length} tasks
          </span>
        </div>
        {doneTasks.length === 0 ? (
          <p className="text-xs text-slate-600">
            No tasks ticked off yet. You can still run a check-in or tick tasks on the 4-Week Plan
            tab.
          </p>
        ) : (
          <ul className="space-y-1 text-xs text-slate-700">
            {doneTasks.map((t) => (
              <li key={t.id} className="truncate">
                · {t.dayLabel}: {t.title}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl bg-slate-50 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
            <XCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <span>Missed / Pending in Week {reviewedWeek}</span>
          </span>
          <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
            {missedTasks.length} tasks
          </span>
        </div>
        {missedTasks.length === 0 ? (
          <p className="text-xs text-emerald-700 font-medium">
            All tasks completed! Next week can accelerate into tougher interview rounds.
          </p>
        ) : (
          <ul className="space-y-1 text-xs text-slate-700">
            {missedTasks.map((t) => (
              <li key={t.id} className="truncate">
                · {t.dayLabel}: {t.title}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
