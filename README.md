# PrepOS — Your AI placement companion

A mobile-friendly CareerOS for B.Tech students targeting product-based companies, with zero login friction.

## Problem

B.Tech students preparing for product-based software roles often juggle scattered DSA sheets, generic project lists, and unrealistic study schedules without knowing where their actual interview gaps lie—or how to adjust when college exams or missed days derail their plan.

## Features

1. **Zero-Login Onboarding & Demo Student**: Captures optional name, B.Tech year, engineering branch, target role, target product companies, self-rated skills (`1–5`), existing projects, and daily study hours—plus a one-click **Load demo student** button.
2. **Skill Gap Analysis**: Compares the student's profile against real product-company expectations, surfacing concrete strengths, key gaps, and ranked priorities with an explicit reason for each.
3. **4-Week Adaptive Roadmap**: Generates a 4-week daily checklist sized to the student's study hours per day with instant task tick-off and progress tracking.
4. **3 Gap-Closing Projects**: Recommends three portfolio projects tailored to close the student's biggest gaps, complete with features, tech stack, and expandable/copyable README outlines.
5. **Career Agent (Local Storage + Weekly Check-In)**: Persists the student's profile and checklist progress in browser `localStorage`. On weekly check-in, reviews completed vs. missed tasks, re-plans the next week, explains what changed and why, and lets the student accept or edit the updated plan inline.

## AI Usage & Reliability

- **Server-Side Gemini API**: All calls to `@google/genai` run strictly on the Express backend (`/api/prepos/generate` and `/api/prepos/checkin`), keeping `GEMINI_API_KEY` server-side.
- **Structured JSON Outputs**: Uses Gemini `responseMimeType: "application/json"` with explicit `responseSchema` definitions for predictable skill gaps, roadmaps, projects, and weekly check-in proposals.
- **503 Retry & Model Fallback**: Automatically retries `gemini-4-hydrogen` on HTTP `503` / `UNAVAILABLE` responses after `2s`, `4s`, and `8s`, then switches to `gemini-3.1-flash-lite` if `503` persists.
- **Graceful UX**: Never displays raw JSON errors; surfaces friendly error states with a **Retry** action while preserving user input. For the demo student only, if the AI service is unavailable, displays a pre-built sample result clearly labeled **"Sample result (AI unavailable)"**.

## Architecture

- **Frontend (`src/`)**:
  - `components/` — Modular views (`OnboardingView`, `SkillGapView`, `RoadmapView`, `ProjectsView`, `CareerAgentView`), `onboarding/` and `agent/` subcomponents, `TopNav`, `WorkspaceAlerts`, and `AppErrorBoundary`.
  - `hooks/` — `usePrepOSWorkspace` centralizes workspace state, browser storage synchronization, and AI plan / check-in orchestration.
  - `services/` — `preposApi.ts` handles typed client-side API requests and 60-second request timeouts.
  - `utils/` — Pure plan validation and completion helpers (`planLogic.ts`), data normalizers (`normalizers.ts`), resilient browser persistence (`storage.ts`), and demo fallback builders (`demoFallback.ts`).
  - `constants/` & `types/` — Shared validation limits, user-facing error copy, and strict TypeScript domain interfaces.
- **Backend (`server.ts`, `src/server/`)**:
  - `server.ts` — Express server entry point mounting the API router, Vite dev middleware in development, and built static assets (`dist/`) in production while keeping `GEMINI_API_KEY` strictly server-side.
  - `src/server/` — API factory and error handling (`app.ts`), defensive HTTP headers & rate limiting (`security.ts`), strict request validation (`validation.ts`), AI response normalization (`responseValidation.ts`), structured Gemini prompts (`geminiService.ts`), and `503` exponential retry/fallback (`geminiRetry.ts`).

## How to Run

### Prerequisites

- Node.js 22+
- A Gemini API key configured in `.env` (or environment variables) as `GEMINI_API_KEY`

### Setup & Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Testing, Linting & Quality Checks

All automated tests mock `@google/genai` and `fetch` locally—no real API key is required to run the suite.

```bash
npm run lint           # ESLint (zero warnings allowed)
npm run format:check   # Prettier formatting check
npm run typecheck      # Strict TypeScript check (tsc --noEmit)
npm run test           # Vitest unit, integration, API, and axe accessibility tests
npm run test:coverage  # Vitest with v8 coverage report and thresholds
```

### Production Build

```bash
npm run build
NODE_ENV=production npm start
```
