import {
  ACADEMIC_YEARS,
  INPUT_LIMITS,
  MAX_STUDY_HOURS,
  MIN_STUDY_HOURS,
  PREPOS_MESSAGES,
} from '../constants/prepos.ts';
import type { DailyTask, StudentProfile, WeekPlan } from '../types/prepos.ts';

/** Result returned by student profile validation. */
export interface ProfileValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/** Summary metrics for a single roadmap week. */
export interface WeekProgressSummary {
  total: number;
  completed: number;
  missed: number;
  completionPct: number;
  doneTasks: DailyTask[];
  missedTasks: DailyTask[];
  plannedHours: number;
  completedHours: number;
}

/** Aggregate metrics across the full 4-week roadmap. */
export interface OverallProgressSummary {
  totalTasks: number;
  completedTasks: number;
  overallPct: number;
  totalHoursPlanned: number;
  totalHoursCompleted: number;
}

/**
 * Validates a student's onboarding profile before submission to the AI service.
 * Enforces required fields, study hour bounds, skill ratings, and maximum lengths.
 */
export function validateStudentProfile(profile: StudentProfile): ProfileValidationResult {
  const errors: Record<string, string> = {};

  if (!profile.year || !ACADEMIC_YEARS.includes(profile.year)) {
    errors.year = 'Select your current B.Tech year.';
  }

  const trimmedName = typeof profile.name === 'string' ? profile.name.trim() : '';
  if (trimmedName.length > INPUT_LIMITS.maxNameLength) {
    errors.name = `Name must be ${INPUT_LIMITS.maxNameLength} characters or fewer.`;
  }

  const trimmedBranch = typeof profile.branch === 'string' ? profile.branch.trim() : '';
  if (trimmedBranch.length < 2) {
    errors.branch = 'Enter your engineering branch (e.g. CSE, IT, ECE).';
  } else if (trimmedBranch.length > INPUT_LIMITS.maxBranchLength) {
    errors.branch = `Branch must be ${INPUT_LIMITS.maxBranchLength} characters or fewer.`;
  }

  const trimmedRole = typeof profile.targetRole === 'string' ? profile.targetRole.trim() : '';
  if (trimmedRole.length < 2) {
    errors.targetRole = 'Enter the role you are aiming for.';
  } else if (trimmedRole.length > INPUT_LIMITS.maxRoleLength) {
    errors.targetRole = `Target role must be ${INPUT_LIMITS.maxRoleLength} characters or fewer.`;
  }

  const validCompanies = Array.isArray(profile.targetCompanies)
    ? profile.targetCompanies.filter((c) => typeof c === 'string' && c.trim().length > 0)
    : [];
  if (validCompanies.length === 0) {
    errors.targetCompanies = 'Add at least one target product company.';
  } else if (validCompanies.length > INPUT_LIMITS.maxCompaniesCount) {
    errors.targetCompanies = `Select up to ${INPUT_LIMITS.maxCompaniesCount} target companies.`;
  } else if (validCompanies.some((c) => c.trim().length > INPUT_LIMITS.maxCompanyLength)) {
    errors.targetCompanies = `Each company name must be ${INPUT_LIMITS.maxCompanyLength} characters or fewer.`;
  }

  const validSkills = Array.isArray(profile.skills)
    ? profile.skills.filter(
        (s) =>
          s &&
          typeof s.name === 'string' &&
          s.name.trim().length > 0 &&
          s.name.trim().length <= INPUT_LIMITS.maxSkillNameLength &&
          Number.isInteger(s.rating) &&
          s.rating >= 1 &&
          s.rating <= 5
      )
    : [];
  if (!Array.isArray(profile.skills) || profile.skills.length === 0) {
    errors.skills = 'Rate at least one skill from 1 to 5.';
  } else if (profile.skills.length > INPUT_LIMITS.maxSkillsCount) {
    errors.skills = `List up to ${INPUT_LIMITS.maxSkillsCount} skills.`;
  } else if (validSkills.length !== profile.skills.length) {
    errors.skills = `Each skill must have a name (1–${INPUT_LIMITS.maxSkillNameLength} chars) and rating from 1 to 5.`;
  }

  if (Array.isArray(profile.projectsDone)) {
    if (profile.projectsDone.length > INPUT_LIMITS.maxProjectsDoneCount) {
      errors.projectsDone = `List up to ${INPUT_LIMITS.maxProjectsDoneCount} existing projects.`;
    } else if (
      profile.projectsDone.some(
        (p) => typeof p !== 'string' || p.trim().length > INPUT_LIMITS.maxProjectNameLength
      )
    ) {
      errors.projectsDone = `Each project description must be ${INPUT_LIMITS.maxProjectNameLength} characters or fewer.`;
    }
  }

  if (
    typeof profile.studyHoursPerDay !== 'number' ||
    !Number.isFinite(profile.studyHoursPerDay) ||
    profile.studyHoursPerDay < MIN_STUDY_HOURS ||
    profile.studyHoursPerDay > MAX_STUDY_HOURS
  ) {
    errors.studyHoursPerDay = `Study hours per day must be between ${MIN_STUDY_HOURS} and ${MAX_STUDY_HOURS}.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Immutably toggles the `completed` flag of a specific task within a roadmap week.
 */
export function toggleTaskCompletion(
  roadmap: WeekPlan[],
  weekNumber: number,
  taskId: string
): WeekPlan[] {
  return roadmap.map((week) => {
    if (week.weekNumber !== weekNumber) {
      return week;
    }
    return {
      ...week,
      tasks: week.tasks.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task
      ),
    };
  });
}

/**
 * Computes completion counts, percentage, and hours for a single roadmap week.
 */
export function summarizeWeekProgress(week: WeekPlan | undefined): WeekProgressSummary {
  if (!week || !Array.isArray(week.tasks) || week.tasks.length === 0) {
    return {
      total: 0,
      completed: 0,
      missed: 0,
      completionPct: 0,
      doneTasks: [],
      missedTasks: [],
      plannedHours: 0,
      completedHours: 0,
    };
  }

  const doneTasks = week.tasks.filter((t) => t.completed);
  const missedTasks = week.tasks.filter((t) => !t.completed);
  const total = week.tasks.length;
  const completed = doneTasks.length;
  const missed = missedTasks.length;
  const completionPct = Math.round((completed / total) * 100);
  const plannedHours = Number(
    week.tasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0).toFixed(1)
  );
  const completedHours = Number(
    doneTasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0).toFixed(1)
  );

  return {
    total,
    completed,
    missed,
    completionPct,
    doneTasks,
    missedTasks,
    plannedHours,
    completedHours,
  };
}

/**
 * Computes overall task and hour completion metrics across all weeks in a roadmap.
 */
export function computeOverallProgress(roadmap: WeekPlan[]): OverallProgressSummary {
  let totalTasks = 0;
  let completedTasks = 0;
  let totalHoursPlanned = 0;
  let totalHoursCompleted = 0;

  for (const week of roadmap) {
    for (const task of week.tasks) {
      totalTasks += 1;
      const hrs = Number(task.estimatedHours) || 0;
      totalHoursPlanned += hrs;
      if (task.completed) {
        completedTasks += 1;
        totalHoursCompleted += hrs;
      }
    }
  }

  return {
    totalTasks,
    completedTasks,
    overallPct: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
    totalHoursPlanned: Number(totalHoursPlanned.toFixed(1)),
    totalHoursCompleted: Number(totalHoursCompleted.toFixed(1)),
  };
}

/**
 * Replaces or inserts the target week's theme, goal, and tasks after a check-in proposal
 * is accepted or edited.
 */
export function applyCheckInPlan(
  roadmap: WeekPlan[],
  targetWeek: number,
  updatedTheme: string,
  updatedGoal: string,
  updatedTasks: DailyTask[]
): WeekPlan[] {
  const sanitizedTasks = updatedTasks.map((task, idx) => ({
    ...task,
    id: task.id || `w${targetWeek}-d${idx + 1}`,
    day: task.day || idx + 1,
    estimatedHours: Math.max(0.25, Number(task.estimatedHours) || 1),
    completed: Boolean(task.completed),
  }));

  const exists = roadmap.some((w) => w.weekNumber === targetWeek);
  if (!exists) {
    return [
      ...roadmap,
      {
        weekNumber: targetWeek,
        theme: updatedTheme,
        goal: updatedGoal,
        tasks: sanitizedTasks,
      },
    ];
  }

  return roadmap.map((week) =>
    week.weekNumber === targetWeek
      ? {
          ...week,
          theme: updatedTheme,
          goal: updatedGoal,
          tasks: sanitizedTasks,
        }
      : week
  );
}

/**
 * Converts unknown errors into safe, plain-language user messages without exposing
 * raw JSON payloads or stack traces.
 */
export function extractFriendlyErrorMessage(err: unknown): string {
  if (!err) {
    return PREPOS_MESSAGES.genericAdvisorError;
  }

  const raw =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : '';

  const trimmed = raw.trim();
  const looksLikeJsonOrStack =
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed.includes('"error"') ||
    trimmed.includes('stack') ||
    trimmed.includes('SyntaxError') ||
    trimmed.includes('TypeError');

  if (!trimmed || looksLikeJsonOrStack) {
    return PREPOS_MESSAGES.unavailableAdvisorError;
  }

  if (trimmed.length > 220) {
    return PREPOS_MESSAGES.temporaryDelayError;
  }

  return trimmed;
}
