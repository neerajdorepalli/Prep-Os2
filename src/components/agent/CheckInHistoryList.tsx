import type { CheckInHistoryItem } from '../../types/prepos.ts';

interface CheckInHistoryListProps {
  history: CheckInHistoryItem[];
}

/**
 * Displays the historical log of accepted or edited weekly Career Agent check-ins.
 */
export function CheckInHistoryList({ history }: CheckInHistoryListProps) {
  if (history.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
      <h2 className="text-base font-bold text-slate-900">Check-In Log</h2>
      <ul className="divide-y divide-slate-100">
        {history.map((item) => (
          <li key={item.id} className="py-3 first:pt-1 last:pb-0 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="font-medium text-slate-800">
                Week {item.reviewedWeek} → Week {item.targetWeek} ({item.actionTaken})
              </span>
              <span className="font-mono tabular-nums">
                {item.doneCount} done · {item.missedCount} missed
              </span>
            </div>
            {item.changesExplanation[0] && (
              <p className="text-xs text-slate-600">{item.changesExplanation[0]}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
