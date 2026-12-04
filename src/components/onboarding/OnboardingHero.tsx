import { UserCheck } from 'lucide-react';

interface OnboardingHeroProps {
  isSubmitting: boolean;
  hasExistingPlan: boolean;
  onLoadDemo: () => void;
  onCancelEdit?: () => void;
}

/**
 * Left sticky overview column on the onboarding screen summarizing PrepOS capabilities
 * and offering the one-click demo student loader.
 */
export function OnboardingHero({
  isSubmitting,
  hasExistingPlan,
  onLoadDemo,
  onCancelEdit,
}: OnboardingHeroProps) {
  return (
    <section className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
      <div className="space-y-3">
        <p className="text-xs font-medium tracking-wide text-blue-700">
          Your AI placement companion
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
          Turn your B.Tech semester into a clear product-company roadmap.
        </h1>
        <p className="text-base text-slate-600 leading-relaxed max-w-prose">
          PrepOS benchmarks your current skills against real SDE interviews, builds a 4-week plan
          around your daily study budget, and adapts every Sunday as you check in. No sign-up
          required.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onLoadDemo}
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 text-sm font-semibold hover:bg-blue-100 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Load demo student</span>
        </button>
        {hasExistingPlan && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Return to active plan
          </button>
        )}
      </div>

      <div className="border-t border-slate-200 pt-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">What your CareerOS builds</h2>
        <ol className="space-y-3 text-sm text-slate-600">
          <li className="flex items-start gap-3">
            <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 tabular-nums">
              01
            </span>
            <span>
              <strong className="font-medium text-slate-900">Skill Gap Audit</strong> — Honest
              strengths, missing interview pillars, and ranked priorities with reasons.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 tabular-nums">
              02
            </span>
            <span>
              <strong className="font-medium text-slate-900">4-Week Daily Roadmap</strong> — Tasks
              sized to your exact hours per day so you can actually finish them.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 tabular-nums">
              03
            </span>
            <span>
              <strong className="font-medium text-slate-900">3 Gap-Closing Projects</strong> —
              Features, tech stack, and ready-to-use README outlines.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 tabular-nums">
              04
            </span>
            <span>
              <strong className="font-medium text-slate-900">Weekly Career Agent</strong> — Reviews
              done vs missed tasks in local storage and re-plans next week with you.
            </span>
          </li>
        </ol>
      </div>
    </section>
  );
}
