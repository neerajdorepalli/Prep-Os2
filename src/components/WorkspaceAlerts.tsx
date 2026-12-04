import { AlertCircle, Info, RotateCcw } from 'lucide-react';

interface CorruptedStorageBannerProps {
  message: string;
  onReset: () => void;
}

/**
 * Displays a recoverable alert banner when stored browser data cannot be parsed.
 */
export function CorruptedStorageBanner({ message, onReset }: CorruptedStorageBannerProps) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-5">
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm text-red-900">
            <p className="font-semibold">Saved data could not be restored</p>
            <p className="text-red-800 mt-0.5">{message}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}

interface SampleFallbackBannerProps {
  isRetrying: boolean;
  onRetryLiveAI: () => void;
}

/**
 * Displays a status banner when the demo student falls back to pre-built sample guidance.
 */
export function SampleFallbackBanner({ isRetrying, onRetryLiveAI }: SampleFallbackBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5">
        <Info className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm text-amber-950">
          <strong className="font-semibold">Sample result (AI unavailable)</strong> — Showing
          pre-built sample guidance for the demo student because the AI service could not be reached
          right now.
        </p>
      </div>
      <button
        type="button"
        onClick={onRetryLiveAI}
        disabled={isRetrying}
        className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg border border-amber-400 bg-white text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{isRetrying ? 'Retrying...' : 'Retry Live AI'}</span>
      </button>
    </div>
  );
}

interface WorkspaceErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

/**
 * Displays a dismissible workspace-level error banner.
 */
export function WorkspaceErrorBanner({ message, onDismiss }: WorkspaceErrorBannerProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2 text-sm text-red-800">
        <AlertCircle className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-semibold text-red-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 rounded px-1.5 py-0.5"
      >
        Dismiss
      </button>
    </div>
  );
}
