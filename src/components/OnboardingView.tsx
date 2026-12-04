import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Loader2, RotateCcw } from 'lucide-react';
import { ACADEMIC_YEARS, COMMON_BRANCHES, SUGGESTED_ROLES } from '../constants/prepos.ts';
import type { StudentProfile } from '../types/prepos.ts';
import { validateStudentProfile } from '../utils/planLogic.ts';
import { OnboardingHero } from './onboarding/OnboardingHero.tsx';
import { ProjectsDoneField } from './onboarding/ProjectsDoneField.tsx';
import { SkillsRatingField } from './onboarding/SkillsRatingField.tsx';
import { TargetCompaniesField } from './onboarding/TargetCompaniesField.tsx';

interface OnboardingViewProps {
  profile: StudentProfile;
  onChangeProfile: (updated: StudentProfile) => void;
  onLoadDemo: () => void;
  onSubmit: (profile: StudentProfile) => void;
  isSubmitting: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  hasExistingPlan: boolean;
  onCancelEdit?: () => void;
}

/**
 * Onboarding and profile-editing screen capturing B.Tech student details, target roles,
 * companies, skills, projects, and daily study hours.
 */
export function OnboardingView({
  profile,
  onChangeProfile,
  onLoadDemo,
  onSubmit,
  isSubmitting,
  errorMessage,
  onRetry,
  hasExistingPlan,
  onCancelEdit,
}: OnboardingViewProps) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const errorAlertRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (errorMessage && errorAlertRef.current) {
      errorAlertRef.current.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }
  }, [errorMessage]);

  const updateField = <K extends keyof StudentProfile>(key: K, value: StudentProfile[K]) => {
    const keepDemo =
      key === 'isDemoStudent'
        ? Boolean(value)
        : key === 'name'
          ? String(value ?? '').trim() === 'Aarav Sharma' && Boolean(profile.isDemoStudent)
          : Boolean(profile.isDemoStudent);
    const next: StudentProfile = {
      ...profile,
      [key]: value,
      isDemoStudent: keepDemo,
    };
    onChangeProfile(next);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const validation = validateStudentProfile(profile);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      const fieldOrder = [
        'year',
        'branch',
        'studyHoursPerDay',
        'targetRole',
        'targetCompanies',
        'skills',
      ] as const;
      const firstKey =
        fieldOrder.find((key) => validation.errors[key]) ?? Object.keys(validation.errors)[0];
      if (firstKey) {
        requestAnimationFrame(() => {
          const el = document.getElementById(`field-${firstKey}`);
          if (el) {
            el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
            const focusTarget = el.querySelector<HTMLElement>('input, select, button');
            focusTarget?.focus({ preventScroll: true });
          }
        });
      }
      return;
    }
    setFieldErrors({});
    onSubmit(profile);
  };

  const handleDemoClick = () => {
    setFieldErrors({});
    onLoadDemo();
  };

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <OnboardingHero
          isSubmitting={isSubmitting}
          hasExistingPlan={hasExistingPlan}
          onLoadDemo={handleDemoClick}
          onCancelEdit={onCancelEdit}
        />

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-8">
          <form onSubmit={handleFormSubmit} noValidate className="space-y-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Student Profile</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Saved locally in your browser · Takes about 60 seconds
                </p>
              </div>
              {profile.isDemoStudent && (
                <span className="text-xs font-medium text-blue-700">Demo profile loaded</span>
              )}
            </div>

            {errorMessage && (
              <div
                ref={errorAlertRef}
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="h-5 w-5 text-red-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-red-900">Could not generate plan</p>
                    <p className="text-sm text-red-800 mt-0.5">{errorMessage}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="student-name"
                  className="block text-sm font-medium text-slate-900 mb-1.5"
                >
                  Name <span className="text-slate-500 font-normal">(optional)</span>
                </label>
                <input
                  id="student-name"
                  type="text"
                  value={profile.name ?? ''}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div id="field-year">
                <span
                  id="year-group-label"
                  className="block text-sm font-medium text-slate-900 mb-1.5"
                >
                  B.Tech Year{' '}
                  <span className="text-red-600" aria-hidden="true">
                    *
                  </span>
                </span>
                <div
                  className="grid grid-cols-4 gap-1.5"
                  role="group"
                  aria-labelledby="year-group-label"
                >
                  {ACADEMIC_YEARS.map((yr) => {
                    const active = profile.year === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => updateField('year', yr)}
                        aria-pressed={active}
                        className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {yr.replace(' Year', '')}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.year && (
                  <p role="alert" className="text-xs text-red-700 mt-1">
                    {fieldErrors.year}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div id="field-branch">
                <label
                  htmlFor="student-branch"
                  className="block text-sm font-medium text-slate-900 mb-1.5"
                >
                  Branch{' '}
                  <span className="text-red-600" aria-hidden="true">
                    *
                  </span>
                </label>
                <select
                  id="student-branch"
                  value={COMMON_BRANCHES.includes(profile.branch) ? profile.branch : 'Other'}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateField('branch', val === 'Other' ? '' : val);
                  }}
                  aria-invalid={Boolean(fieldErrors.branch)}
                  aria-describedby={fieldErrors.branch ? 'error-branch' : undefined}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {COMMON_BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="Other">Other branch</option>
                </select>
                {!COMMON_BRANCHES.includes(profile.branch) && (
                  <input
                    type="text"
                    aria-label="Custom engineering branch"
                    aria-invalid={Boolean(fieldErrors.branch)}
                    value={profile.branch}
                    onChange={(e) => updateField('branch', e.target.value)}
                    placeholder="Enter your branch"
                    className="mt-2 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                )}
                {fieldErrors.branch && (
                  <p id="error-branch" role="alert" className="text-xs text-red-700 mt-1">
                    {fieldErrors.branch}
                  </p>
                )}
              </div>

              <div id="field-studyHoursPerDay">
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="study-hours" className="text-sm font-medium text-slate-900">
                    Study hours / day{' '}
                    <span className="text-red-600" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                    {profile.studyHoursPerDay} hrs/day
                  </span>
                </div>
                <input
                  id="study-hours"
                  type="range"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={profile.studyHoursPerDay}
                  onChange={(e) => updateField('studyHoursPerDay', Number(e.target.value))}
                  className="w-full h-11 accent-blue-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                />
                <div className="flex justify-between text-[11px] text-slate-600 font-mono tabular-nums -mt-1">
                  <span>0.5h</span>
                  <span>3h</span>
                  <span>6h</span>
                  <span>10h</span>
                </div>
                {fieldErrors.studyHoursPerDay && (
                  <p role="alert" className="text-xs text-red-700 mt-1">
                    {fieldErrors.studyHoursPerDay}
                  </p>
                )}
              </div>
            </div>

            <div id="field-targetRole">
              <label
                htmlFor="target-role"
                className="block text-sm font-medium text-slate-900 mb-1.5"
              >
                Target Role{' '}
                <span className="text-red-600" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="target-role"
                type="text"
                value={profile.targetRole}
                onChange={(e) => updateField('targetRole', e.target.value)}
                aria-invalid={Boolean(fieldErrors.targetRole)}
                aria-describedby={fieldErrors.targetRole ? 'error-targetRole' : undefined}
                placeholder="e.g. Software Development Engineer (SDE-1)"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {SUGGESTED_ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => updateField('targetRole', role)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      profile.targetRole === role
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
              {fieldErrors.targetRole && (
                <p id="error-targetRole" role="alert" className="text-xs text-red-700 mt-1">
                  {fieldErrors.targetRole}
                </p>
              )}
            </div>

            <TargetCompaniesField
              companies={profile.targetCompanies}
              error={fieldErrors.targetCompanies}
              onChange={(updated) => updateField('targetCompanies', updated)}
            />

            <SkillsRatingField
              skills={profile.skills}
              error={fieldErrors.skills}
              onChange={(updated) => updateField('skills', updated)}
            />

            <ProjectsDoneField
              projectsDone={profile.projectsDone}
              onChange={(updated) => updateField('projectsDone', updated)}
            />

            <div aria-live="polite" className="sr-only">
              {isSubmitting ? 'Building your personalized PrepOS career plan. Please wait.' : ''}
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                No account needed — everything stays saved in your browser.
              </p>
              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Building your PrepOS plan...</span>
                  </>
                ) : (
                  <>
                    <span>Build My PrepOS Plan</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
