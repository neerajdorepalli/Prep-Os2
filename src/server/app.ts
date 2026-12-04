import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { INPUT_LIMITS, PREPOS_MESSAGES } from '../constants/prepos.ts';
import type {
  CheckInResponse,
  GeneratePlanResponse,
  StudentProfile,
  WeeklyCheckInRequest,
} from '../types/prepos.ts';
import { extractFriendlyErrorMessage } from '../utils/planLogic.ts';
import { is503Error, isTimeoutError } from './geminiRetry.ts';
import { generateFullCareerPlan, generateWeeklyReplan } from './geminiService.ts';
import {
  createRateLimiter,
  createSecurityHeadersMiddleware,
  type RateLimiterOptions,
} from './security.ts';
import { validateCheckInRequest, validateGenerateRequest } from './validation.ts';

/** Dependency overrides for testing API routes without live Gemini calls. */
export interface CreateApiAppOptions {
  generatePlan?: (profile: StudentProfile) => Promise<GeneratePlanResponse>;
  runCheckIn?: (input: WeeklyCheckInRequest) => Promise<CheckInResponse>;
  rateLimiter?: RateLimiterOptions;
  isProduction?: boolean;
}

function getErrorStatus(err: unknown): number {
  if (is503Error(err)) return 503;
  if (isTimeoutError(err)) return 504;
  return 500;
}

/**
 * Builds the Express application with security headers, payload size limits,
 * rate-limited AI endpoints, and strict input/response validation.
 */
export function createApiApp(options: CreateApiAppOptions = {}): {
  app: Express;
  resetRateLimiter: () => void;
} {
  const app = express();
  const generatePlan = options.generatePlan ?? generateFullCareerPlan;
  const runCheckIn = options.runCheckIn ?? generateWeeklyReplan;
  const aiRateLimiter = createRateLimiter(options.rateLimiter);

  app.set('trust proxy', [
    'loopback',
    'linklocal',
    'uniquelocal',
    '35.191.0.0/16',
    '130.211.0.0/22',
  ]);
  app.disable('x-powered-by');
  app.use(createSecurityHeadersMiddleware({ isProduction: options.isProduction }));
  app.use(express.json({ limit: INPUT_LIMITS.maxJsonBodyBytes }));

  // Surface oversized JSON payloads cleanly as JSON 413 instead of HTML stack traces
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: unknown }).type === 'entity.too.large'
    ) {
      res.status(413).json({ error: PREPOS_MESSAGES.payloadTooLargeError });
      return;
    }
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/prepos/generate', aiRateLimiter.middleware, async (req, res) => {
    const validation = validateGenerateRequest(req.body);
    if (!validation.ok) {
      res.status(400).json({
        error: validation.error,
        ...(validation.fieldErrors ? { fieldErrors: validation.fieldErrors } : {}),
      });
      return;
    }

    try {
      const plan = await generatePlan(validation.data);
      res.json(plan);
    } catch (err) {
      res.status(getErrorStatus(err)).json({ error: extractFriendlyErrorMessage(err) });
    }
  });

  app.post('/api/prepos/checkin', aiRateLimiter.middleware, async (req, res) => {
    const validation = validateCheckInRequest(req.body);
    if (!validation.ok) {
      res.status(400).json({
        error: validation.error,
        ...(validation.fieldErrors ? { fieldErrors: validation.fieldErrors } : {}),
      });
      return;
    }

    try {
      const result = await runCheckIn(validation.data);
      res.json(result);
    } catch (err) {
      res.status(getErrorStatus(err)).json({ error: extractFriendlyErrorMessage(err) });
    }
  });

  return {
    app,
    resetRateLimiter: aiRateLimiter.reset,
  };
}
