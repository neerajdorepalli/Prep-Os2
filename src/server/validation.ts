import {
  INPUT_LIMITS,
  MAX_REVIEW_WEEK,
  MAX_STUDY_HOURS,
  MAX_WEEK,
  MIN_WEEK,
} from '../constants/prepos.ts';
import type {
  DailyTask,
  SkillLevel,
  StudentProfile,
  WeekPlan,
  WeeklyCheckInRequest,
} from '../types/prepos.ts';
import { isPlainObject } from '../utils/normalizers.ts';
import { validateStudentProfile } from '../utils/planLogic.ts';

/** Result returned by server request payload validators. */
export type ValidationResult<T> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

function sanitizeProfile(raw: Record<string, unknown>): StudentProfile {
  const skills = Array.isArray(raw.skills)
    ? raw.skills.filter(isPlainObject).map((item) => ({
        name: typeof item.name === 'string' ? item.name.trim() : '',
        rating: Number(item.rating) as SkillLevel,
      }))
    : [];

  const targetCompanies = Array.isArray(raw.targetCompanies)
    ? raw.targetCompanies
        .filter((c): c is string => typeof c === 'string')
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  const projectsDone = Array.isArray(raw.projectsDone)
    ? raw.projectsDone
        .filter((p): p is string => typeof p === 'string')
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  return {
    name: typeof raw.name === 'string' ? raw.name.trim() : '',
    year: raw.year as StudentProfile['year'],
    branch: typeof raw.branch === 'string' ? raw.branch.trim() : '',
    targetRole: typeof raw.targetRole === 'string' ? raw.targetRole.trim() : '',
    targetCompanies,
    skills,
    projectsDone,
    studyHoursPerDay: Number(raw.studyHoursPerDay),
    isDemoStudent: Boolean(raw.isDemoStudent),
  };
}

function validateTaskItem(raw: unknown, index: number): DailyTask | null {
  if (!isPlainObject(raw)) return null;

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const dayLabel = typeof raw.dayLabel === 'string' ? raw.dayLabel.trim() : `Day ${index + 1}`;
  const focusArea = typeof raw.focusArea === 'string' ? raw.focusArea.trim() : 'Core Prep';
  const deliverable =
    typeof raw.deliverable === 'string' ? raw.deliverable.trim() : 'Completed milestone';

  if (
    !title ||
    title.length > INPUT_LIMITS.maxTaskTitleLength ||
    dayLabel.length > INPUT_LIMITS.maxTaskDayLabelLength ||
    focusArea.length > INPUT_LIMITS.maxTaskFocusLength ||
    deliverable.length > INPUT_LIMITS.maxTaskDeliverableLength
  ) {
    return null;
  }

  const hours = Number(raw.estimatedHours);
  const safeHours = Number.isFinite(hours) && hours > 0 ? Math.min(MAX_STUDY_HOURS, hours) : 1;
  const day =
    typeof raw.day === 'number' && Number.isFinite(raw.day) && raw.day >= 1
      ? Math.round(raw.day)
      : index + 1;

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id.trim().slice(0, 64)
        : `task-${index + 1}`,
    day,
    dayLabel,
    title,
    focusArea,
    estimatedHours: safeHours,
    deliverable,
    completed: Boolean(raw.completed),
  };
}

function validateTaskList(raw: unknown): DailyTask[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > INPUT_LIMITS.maxCheckInTasksCount) {
    return null;
  }
  const tasks: DailyTask[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const validTask = validateTaskItem(raw[i], i);
    if (!validTask) return null;
    tasks.push(validTask);
  }
  return tasks;
}

function validateWeekPlanPayload(raw: unknown): WeekPlan | null {
  if (!isPlainObject(raw)) return null;

  const weekNumber = Number(raw.weekNumber);
  if (!Number.isInteger(weekNumber) || weekNumber < MIN_WEEK || weekNumber > MAX_WEEK) {
    return null;
  }

  const theme = typeof raw.theme === 'string' ? raw.theme.trim() : '';
  const goal = typeof raw.goal === 'string' ? raw.goal.trim() : '';
  if (
    !theme ||
    theme.length > INPUT_LIMITS.maxWeekThemeLength ||
    goal.length > INPUT_LIMITS.maxWeekGoalLength
  ) {
    return null;
  }

  const tasks = validateTaskList(raw.tasks);
  if (!tasks) return null;

  return {
    weekNumber,
    theme,
    goal,
    tasks,
  };
}

/**
 * Validates and sanitizes the request payload for `POST /api/prepos/generate`.
 */
export function validateGenerateRequest(body: unknown): ValidationResult<StudentProfile> {
  if (!isPlainObject(body) || !isPlainObject(body.profile)) {
    return {
      ok: false,
      error: 'Please complete your student profile before generating a plan.',
    };
  }

  const profile = sanitizeProfile(body.profile);
  const validation = validateStudentProfile(profile);
  if (!validation.valid) {
    const firstError = Object.values(validation.errors)[0] ?? 'Please check your profile inputs.';
    return {
      ok: false,
      error: firstError,
      fieldErrors: validation.errors,
    };
  }

  return { ok: true, data: profile };
}

/**
 * Validates and sanitizes the request payload for `POST /api/prepos/checkin`.
 */
export function validateCheckInRequest(body: unknown): ValidationResult<WeeklyCheckInRequest> {
  if (
    !isPlainObject(body) ||
    !isPlainObject(body.profile) ||
    !isPlainObject(body.currentNextWeek)
  ) {
    return {
      ok: false,
      error: 'Missing weekly check-in details. Please reload and try again.',
    };
  }

  const reviewedWeek = body.reviewedWeek;
  if (
    typeof reviewedWeek !== 'number' ||
    !Number.isInteger(reviewedWeek) ||
    reviewedWeek < MIN_WEEK ||
    reviewedWeek > MAX_REVIEW_WEEK
  ) {
    return {
      ok: false,
      error: `Reviewed week must be between ${MIN_WEEK} and ${MAX_REVIEW_WEEK}.`,
    };
  }

  const profile = sanitizeProfile(body.profile);
  const profileValidation = validateStudentProfile(profile);
  if (!profileValidation.valid) {
    return {
      ok: false,
      error: 'Student profile is incomplete. Please update your profile first.',
      fieldErrors: profileValidation.errors,
    };
  }

  const currentNextWeek = validateWeekPlanPayload(body.currentNextWeek);
  if (!currentNextWeek) {
    return {
      ok: false,
      error: 'Target week plan details are invalid. Please reload and try again.',
    };
  }

  const doneTasks = validateTaskList(body.doneTasks);
  const missedTasks = validateTaskList(body.missedTasks);
  if (!doneTasks || !missedTasks) {
    return {
      ok: false,
      error: 'Submitted task lists exceed limits or contain invalid task items.',
    };
  }

  if (body.studentNote !== undefined && typeof body.studentNote !== 'string') {
    return {
      ok: false,
      error: 'Reflection note must be plain text.',
    };
  }

  const studentNote = typeof body.studentNote === 'string' ? body.studentNote.trim() : '';
  if (studentNote.length > INPUT_LIMITS.maxStudentNoteLength) {
    return {
      ok: false,
      error: `Reflection note must be ${INPUT_LIMITS.maxStudentNoteLength} characters or fewer.`,
    };
  }

  return {
    ok: true,
    data: {
      profile,
      reviewedWeek,
      doneTasks,
      missedTasks,
      currentNextWeek,
      studentNote,
    },
  };
}
