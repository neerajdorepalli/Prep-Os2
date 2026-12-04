import {
  MAX_PROJECTS_RECOMMENDED,
  MAX_WEEK,
  MIN_STUDY_HOURS,
  TASKS_PER_WEEK,
} from '../constants/prepos.ts';
import type {
  CheckInResponse,
  DailyTask,
  GeneratePlanResponse,
  PriorityImpact,
  RecommendedProject,
  SkillGapAnalysis,
  SkillGapItem,
  StudentProfile,
  WeekPlan,
  WeeklyCheckInRequest,
} from '../types/prepos.ts';
import { isPlainObject, toStringArray } from '../utils/normalizers.ts';

/**
 * Strips optional Markdown code fences from Gemini JSON responses and parses safely.
 */
export function parseJsonSafely<T>(rawText: string | undefined, fallbackLabel: string): T {
  if (!rawText || !rawText.trim()) {
    throw new Error(`Received an empty response while generating ${fallbackLabel}. Please retry.`);
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`Could not read the generated ${fallbackLabel}. Please click Retry.`);
  }
}

function normalizeTaskListFromAI(
  rawTasks: unknown,
  weekNum: number,
  studyHoursPerDay: number,
  idPrefix: string
): DailyTask[] {
  if (!Array.isArray(rawTasks)) return [];

  return rawTasks
    .slice(0, TASKS_PER_WEEK)
    .filter(isPlainObject)
    .map((task, idx): DailyTask | null => {
      const title = typeof task.title === 'string' ? task.title.trim() : '';
      if (!title) return null;

      const day =
        typeof task.day === 'number' && Number.isFinite(task.day) && task.day >= 1
          ? Math.round(task.day)
          : idx + 1;
      const hours = Number(task.estimatedHours);
      const boundedHours = Math.min(
        studyHoursPerDay,
        Math.max(MIN_STUDY_HOURS, Number.isFinite(hours) && hours > 0 ? hours : studyHoursPerDay)
      );

      return {
        id:
          typeof task.id === 'string' && task.id.trim().length > 0
            ? task.id.trim()
            : `${idPrefix}${weekNum}-d${idx + 1}`,
        day,
        dayLabel:
          typeof task.dayLabel === 'string' && task.dayLabel.trim().length > 0
            ? task.dayLabel.trim()
            : `Day ${day}`,
        title,
        focusArea:
          typeof task.focusArea === 'string' && task.focusArea.trim().length > 0
            ? task.focusArea.trim()
            : 'Core Prep',
        estimatedHours: Number(boundedHours.toFixed(1)),
        deliverable:
          typeof task.deliverable === 'string' && task.deliverable.trim().length > 0
            ? task.deliverable.trim()
            : 'Completed practice log',
        completed: false,
      };
    })
    .filter((task): task is DailyTask => task !== null);
}

function normalizeGapItemsFromAI(raw: unknown): SkillGapItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isPlainObject)
    .map((item) => ({
      skill: typeof item.skill === 'string' ? item.skill.trim() : '',
      reason: typeof item.reason === 'string' ? item.reason.trim() : '',
      ...(typeof item.level === 'string' && item.level.trim() ? { level: item.level.trim() } : {}),
    }))
    .filter((item) => item.skill.length > 0 && item.reason.length > 0);
}

function normalizeSkillGapFromAI(raw: unknown): SkillGapAnalysis {
  if (!isPlainObject(raw)) {
    throw new Error(
      'Our AI placement advisor returned an incomplete skill gap summary. Please retry.'
    );
  }

  const summary = typeof raw.summary === 'string' ? raw.summary.trim() : '';
  if (!summary) {
    throw new Error('Our AI placement advisor returned an empty skill gap summary. Please retry.');
  }

  const priorities = Array.isArray(raw.priorities)
    ? raw.priorities
        .filter(isPlainObject)
        .map((p, idx) => {
          const impact: PriorityImpact =
            p.impact === 'Critical' || p.impact === 'High' || p.impact === 'Medium'
              ? p.impact
              : 'High';
          return {
            rank:
              typeof p.rank === 'number' && Number.isFinite(p.rank)
                ? Math.max(1, Math.round(p.rank))
                : idx + 1,
            priority: typeof p.priority === 'string' ? p.priority.trim() : '',
            impact,
            reason: typeof p.reason === 'string' ? p.reason.trim() : '',
          };
        })
        .filter((p) => p.priority.length > 0 && p.reason.length > 0)
    : [];

  return {
    summary,
    strengths: normalizeGapItemsFromAI(raw.strengths),
    gaps: normalizeGapItemsFromAI(raw.gaps),
    priorities,
  };
}

function normalizeProjectsFromAI(raw: unknown): RecommendedProject[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_PROJECTS_RECOMMENDED)
    .filter(isPlainObject)
    .map((proj, idx) => ({
      id:
        typeof proj.id === 'string' && proj.id.trim().length > 0
          ? proj.id.trim()
          : `proj-${idx + 1}`,
      title: typeof proj.title === 'string' ? proj.title.trim() : '',
      gapClosed:
        typeof proj.gapClosed === 'string' && proj.gapClosed.trim()
          ? proj.gapClosed.trim()
          : 'Core interview readiness',
      whyItMatters: typeof proj.whyItMatters === 'string' ? proj.whyItMatters.trim() : '',
      features: toStringArray(proj.features),
      techStack: toStringArray(proj.techStack),
      readmeOutline: typeof proj.readmeOutline === 'string' ? proj.readmeOutline.trim() : '',
    }))
    .filter((proj) => proj.title.length > 0 && proj.whyItMatters.length > 0);
}

/**
 * Validates and normalizes the raw AI JSON payload for a full CareerOS plan,
 * clamping study hours and rejecting incomplete or malformed structures.
 */
export function validateAndNormalizeCareerPlan(
  raw: unknown,
  profile: StudentProfile,
  modelUsed: string
): GeneratePlanResponse {
  if (!isPlainObject(raw)) {
    throw new Error('Our AI placement advisor returned an invalid career plan. Please retry.');
  }

  const skillGap = normalizeSkillGapFromAI(raw.skillGap);

  const rawRoadmap = Array.isArray(raw.roadmap) ? raw.roadmap.slice(0, MAX_WEEK) : [];
  const roadmap: WeekPlan[] = rawRoadmap
    .filter(isPlainObject)
    .map((week, wIdx) => {
      const weekNumber =
        typeof week.weekNumber === 'number' && Number.isFinite(week.weekNumber)
          ? Math.min(MAX_WEEK, Math.max(1, Math.round(week.weekNumber)))
          : wIdx + 1;
      const tasks = normalizeTaskListFromAI(week.tasks, weekNumber, profile.studyHoursPerDay, 'w');
      return {
        weekNumber,
        theme:
          typeof week.theme === 'string' && week.theme.trim()
            ? week.theme.trim()
            : `Week ${weekNumber} Plan`,
        goal:
          typeof week.goal === 'string' && week.goal.trim()
            ? week.goal.trim()
            : 'Complete planned daily tasks.',
        tasks,
      };
    })
    .filter((week) => week.tasks.length > 0);

  if (roadmap.length === 0) {
    throw new Error('Our AI placement advisor returned an incomplete roadmap. Please retry.');
  }

  const projects = normalizeProjectsFromAI(raw.projects);
  if (projects.length === 0) {
    throw new Error('Our AI placement advisor returned no project recommendations. Please retry.');
  }

  return {
    skillGap,
    roadmap,
    projects,
    modelUsed,
  };
}

/**
 * Validates and normalizes the raw AI JSON payload for a weekly Career Agent check-in.
 */
export function validateAndNormalizeCheckInProposal(
  raw: unknown,
  input: WeeklyCheckInRequest,
  modelUsed: string
): CheckInResponse {
  if (!isPlainObject(raw)) {
    throw new Error('Our AI Career Agent returned an invalid check-in proposal. Please retry.');
  }

  const targetWeek = Math.min(MAX_WEEK, input.reviewedWeek + 1);
  const summary = typeof raw.summary === 'string' ? raw.summary.trim() : '';
  const proposedTheme = typeof raw.proposedTheme === 'string' ? raw.proposedTheme.trim() : '';
  const proposedGoal = typeof raw.proposedGoal === 'string' ? raw.proposedGoal.trim() : '';
  const proposedTasks = normalizeTaskListFromAI(
    raw.proposedTasks,
    targetWeek,
    input.profile.studyHoursPerDay,
    'replan-w'
  );

  if (!summary || !proposedTheme || !proposedGoal || proposedTasks.length === 0) {
    throw new Error(
      'Our AI Career Agent returned an incomplete weekly re-plan. Please click Retry.'
    );
  }

  return {
    proposal: {
      reviewedWeek: input.reviewedWeek,
      targetWeek,
      summary,
      changesExplanation: toStringArray(raw.changesExplanation),
      proposedTheme,
      proposedGoal,
      proposedTasks,
      createdAt: new Date().toISOString(),
      status: 'pending',
    },
    modelUsed,
  };
}
