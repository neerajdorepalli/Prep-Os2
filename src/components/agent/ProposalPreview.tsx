import type { CheckInProposal } from '../../types/prepos.ts';

interface ProposalPreviewProps {
  proposal: CheckInProposal;
  onDiscard: () => void;
}

/**
 * Read-only preview of the Career Agent's proposed daily tasks for the upcoming week.
 */
export function ProposalPreview({ proposal, onDiscard }: ProposalPreviewProps) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-700">
        <strong className="font-semibold text-slate-900">Goal:</strong> {proposal.proposedGoal}
      </p>
      <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
        {proposal.proposedTasks.map((t) => (
          <li
            key={t.id}
            className="p-3.5 sm:px-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <p className="text-xs text-slate-600">
                <span className="font-mono font-medium text-slate-700 tabular-nums">
                  {t.dayLabel}
                </span>{' '}
                · {t.focusArea}
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">{t.title}</p>
              <p className="text-xs text-slate-600 mt-0.5">Deliverable: {t.deliverable}</p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
              {t.estimatedHours}h
            </span>
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onDiscard}
          className="text-xs font-medium text-slate-600 hover:text-slate-900 py-1.5 px-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Discard proposal
        </button>
      </div>
    </div>
  );
}
