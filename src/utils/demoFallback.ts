import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../data/demoStudent.ts';
import type { CareerPlanState, CheckInProposal, DailyTask } from '../types/prepos.ts';

/**
 * Builds a complete fallback workspace plan for the demo student when live AI is unreachable.
 */
export function buildDemoFallbackPlan(isSampleFallback = true): CareerPlanState {
  return {
    profile: {
      ...DEMO_STUDENT_PROFILE,
      skills: DEMO_STUDENT_PROFILE.skills.map((s) => ({ ...s })),
      targetCompanies: [...DEMO_STUDENT_PROFILE.targetCompanies],
      projectsDone: [...DEMO_STUDENT_PROFILE.projectsDone],
    },
    skillGap: DEMO_SKILL_GAP,
    roadmap: DEMO_ROADMAP.map((w) => ({
      ...w,
      tasks: w.tasks.map((t) => ({ ...t })),
    })),
    projects: DEMO_PROJECTS,
    currentWeek: 1,
    pendingCheckIn: null,
    checkInHistory: [],
    isSampleFallback,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Generates an adaptive demo check-in proposal locally when the AI service is unavailable
 * for the demo student profile.
 */
export function createDemoFallbackCheckIn(
  reviewedWeek: number,
  doneTasks: DailyTask[],
  missedTasks: DailyTask[],
  studyHoursPerDay: number
): CheckInProposal {
  const targetWeek = Math.min(4, reviewedWeek + 1);
  const carryOver = missedTasks.slice(0, 2);

  const explanations: string[] = [
    `Reviewed ${doneTasks.length} completed and ${missedTasks.length} missed tasks from Week ${reviewedWeek}.`,
    carryOver.length > 0
      ? `Carried forward ${carryOver.length} high-priority missed topic(s) into early Week ${targetWeek} with lighter 1.5h blocks so you don't burn out.`
      : `All Week ${reviewedWeek} tasks were completed — increased Week ${targetWeek} focus on timed mock coding and project depth.`,
    `Balanced daily workload to fit your ${studyHoursPerDay} hr/day budget with a lighter buffer day on Sunday.`,
  ];

  const baseTasks: DailyTask[] = [
    ...(carryOver.length > 0
      ? carryOver.map((task, idx) => ({
          ...task,
          id: `w${targetWeek}-carry-${idx + 1}`,
          day: idx + 1,
          dayLabel: `Day ${idx + 1} · ${idx === 0 ? 'Mon' : 'Tue'}`,
          title: `Catch-up: ${task.title}`,
          estimatedHours: Math.min(
            studyHoursPerDay,
            Math.max(1, Number((studyHoursPerDay * 0.6).toFixed(1)))
          ),
          completed: false,
        }))
      : [
          {
            id: `w${targetWeek}-d1`,
            day: 1,
            dayLabel: 'Day 1 · Mon',
            title: 'Timed Graph & Tree Mediums (2 problems)',
            focusArea: 'DSA',
            estimatedHours: Math.min(studyHoursPerDay, 1.5),
            deliverable: '2 optimal solutions with complexity notes',
            completed: false,
          },
          {
            id: `w${targetWeek}-d2`,
            day: 2,
            dayLabel: 'Day 2 · Tue',
            title: 'SQL Indexing & Transaction Isolation Lab',
            focusArea: 'SQL & Databases',
            estimatedHours: Math.min(studyHoursPerDay, 1.5),
            deliverable: 'Benchmarked query plan improvements',
            completed: false,
          },
        ]),
    {
      id: `w${targetWeek}-d3`,
      day: 3,
      dayLabel: 'Day 3 · Wed',
      title: 'LLD Machine Coding: Extensible Notification Dispatcher',
      focusArea: 'System Design',
      estimatedHours: studyHoursPerDay,
      deliverable: 'Clean modular TypeScript classes + unit tests',
      completed: false,
    },
    {
      id: `w${targetWeek}-d4`,
      day: 4,
      dayLabel: 'Day 4 · Thu',
      title: 'Portfolio Project Core Endpoint + Integration Tests',
      focusArea: 'Project',
      estimatedHours: studyHoursPerDay,
      deliverable: 'Working API route with error & retry coverage',
      completed: false,
    },
    {
      id: `w${targetWeek}-d5`,
      day: 5,
      dayLabel: 'Day 5 · Fri',
      title: 'OS Concurrency & DBMS Indexing Rapid Revision',
      focusArea: 'Core CS',
      estimatedHours: Math.min(studyHoursPerDay, 2),
      deliverable: '15 interview Q&As answered aloud',
      completed: false,
    },
    {
      id: `w${targetWeek}-d6`,
      day: 6,
      dayLabel: 'Day 6 · Sat',
      title: '90-Min Company-Style Online Assessment Simulation',
      focusArea: 'Mock OA',
      estimatedHours: studyHoursPerDay,
      deliverable: 'Full post-mortem of edge cases missed',
      completed: false,
    },
    {
      id: `w${targetWeek}-d7`,
      day: 7,
      dayLabel: 'Day 7 · Sun',
      title: 'Light Upsolving & Next Weekly Check-in',
      focusArea: 'Review',
      estimatedHours: Math.max(1, Math.min(studyHoursPerDay, 1.5)),
      deliverable: 'Updated progress log & next week calibration',
      completed: false,
    },
  ];

  return {
    reviewedWeek,
    targetWeek,
    summary: `Adaptive Week ${targetWeek} calibration based on your Week ${reviewedWeek} completion (${doneTasks.length}/${doneTasks.length + missedTasks.length} tasks done).`,
    changesExplanation: explanations,
    proposedTheme: `Calibrated Week ${targetWeek}: Recovery & Core Interview Depth`,
    proposedGoal:
      carryOver.length > 0
        ? `Close carried-over gaps from Week ${reviewedWeek} first, then lock in timed LLD and project implementation.`
        : 'Accelerate into timed company-style problem solving and production project testing.',
    proposedTasks: baseTasks,
    createdAt: new Date().toISOString(),
    status: 'pending',
  };
}
