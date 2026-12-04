import type { AcademicYear, SkillLevel, WorkspaceTab } from '../types/prepos.ts';

/** Supported B.Tech academic year options. */
export const ACADEMIC_YEARS: readonly AcademicYear[] = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
];

/** Valid workspace navigation tabs. */
export const WORKSPACE_TABS: readonly WorkspaceTab[] = [
  'skill-gap',
  'roadmap',
  'projects',
  'agent',
];

/** Common engineering branches shown in onboarding. */
export const COMMON_BRANCHES: readonly string[] = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Artificial Intelligence & Data Science',
];

/** Suggested product-company target roles. */
export const SUGGESTED_ROLES: readonly string[] = [
  'Software Development Engineer (SDE-1)',
  'Backend Engineer',
  'Frontend Engineer',
  'Full-Stack Engineer',
  'ML / Data Engineer',
];

/** Suggested target product-based companies. */
export const SUGGESTED_COMPANIES: readonly string[] = [
  'Atlassian',
  'Razorpay',
  'Flipkart',
  'Google',
  'Microsoft',
  'Amazon',
  'Swiggy',
  'Zomato',
];

/** Human-readable labels for skill ratings 1 through 5. */
export const SKILL_RATING_LABELS: Record<SkillLevel, string> = {
  1: 'Beginner',
  2: 'Basic',
  3: 'Intermediate',
  4: 'Strong',
  5: 'Interview Ready',
};

/** Study hour and roadmap week bounds. */
export const MIN_STUDY_HOURS = 0.5;
export const MAX_STUDY_HOURS = 12;
export const DEFAULT_STUDY_HOURS = 2.5;
export const MIN_WEEK = 1;
export const MAX_WEEK = 4;
export const MAX_REVIEW_WEEK = 3;
export const TASKS_PER_WEEK = 7;
export const MAX_PROJECTS_RECOMMENDED = 3;

/** Client-side request timeout for AI generation endpoints (ms). */
export const CLIENT_REQUEST_TIMEOUT_MS = 60_000;

/** Server-side input length and collection bounds. */
export const INPUT_LIMITS = {
  maxJsonBodyBytes: '64kb',
  maxNameLength: 100,
  maxBranchLength: 100,
  maxRoleLength: 120,
  maxCompanyLength: 80,
  maxCompaniesCount: 20,
  maxSkillNameLength: 80,
  maxSkillsCount: 25,
  maxProjectNameLength: 180,
  maxProjectsDoneCount: 20,
  maxStudentNoteLength: 1000,
  maxCheckInTasksCount: 14,
  maxTaskTitleLength: 240,
  maxTaskFocusLength: 80,
  maxTaskDeliverableLength: 300,
  maxTaskDayLabelLength: 60,
  maxWeekThemeLength: 200,
  maxWeekGoalLength: 400,
} as const;

/** Server rate-limiting defaults for AI endpoints. */
export const AI_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
} as const;

/** LocalStorage keys for PrepOS workspace persistence. */
export const STORAGE_KEYS = {
  careerState: 'prepos_career_state_v1',
  draftProfile: 'prepos_draft_profile_v1',
  uiState: 'prepos_ui_state_v1',
} as const;

/** Centralized user-facing status and error messages. */
export const PREPOS_MESSAGES = {
  genericAdvisorError: 'Something went wrong while reaching the AI career advisor. Please retry.',
  unavailableAdvisorError:
    'Our AI placement advisor is temporarily unavailable. Your profile and progress are safe — please try again.',
  temporaryDelayError:
    'Our AI placement advisor ran into a temporary delay. Please click Retry to try again.',
  incompletePlanError: 'Our AI placement advisor returned an incomplete plan. Please try again.',
  generateTimeoutError:
    'Our AI placement advisor took longer than 60 seconds. Your profile and progress are safe — please click Retry to try again.',
  checkInUnavailableError: 'Career Agent could not connect right now. Please retry.',
  checkInTimeoutError: 'Career Agent took longer than 60 seconds. Please click Retry to try again.',
  corruptedStorageMessage:
    'Some saved PrepOS data in your browser is corrupted or unreadable. Reset saved data to start cleanly.',
  missingApiKeyError:
    'AI placement service is not configured yet. Please add a valid Gemini API key in Settings > Secrets and try again.',
  rateLimitError: 'Too many AI requests right now. Please wait a moment and try again.',
  payloadTooLargeError: 'Submitted request is too large. Please shorten your inputs and try again.',
} as const;
