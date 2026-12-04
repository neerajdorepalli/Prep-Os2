import { CLIENT_REQUEST_TIMEOUT_MS, PREPOS_MESSAGES } from '../constants/prepos.ts';
import type {
  CheckInResponse,
  GeneratePlanResponse,
  StudentProfile,
  WeeklyCheckInRequest,
} from '../types/prepos.ts';

async function postJsonWithTimeout<T>(
  url: string,
  body: unknown,
  fallbackError: string,
  timeoutMessage: string,
  timeoutMs = CLIENT_REQUEST_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const msg =
        payload && typeof payload === 'object' && 'error' in payload
          ? String((payload as { error: unknown }).error)
          : fallbackError;
      throw new Error(msg);
    }

    return payload as T;
  } catch (err) {
    if (timedOut) {
      throw new Error(timeoutMessage, { cause: err });
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Calls the backend `/api/prepos/generate` route and validates the returned plan structure.
 */
export async function requestGeneratedCareerPlan(
  profile: StudentProfile,
  timeoutMs = CLIENT_REQUEST_TIMEOUT_MS
): Promise<GeneratePlanResponse> {
  const data = await postJsonWithTimeout<Partial<GeneratePlanResponse>>(
    '/api/prepos/generate',
    { profile },
    PREPOS_MESSAGES.unavailableAdvisorError,
    PREPOS_MESSAGES.generateTimeoutError,
    timeoutMs
  );

  if (
    !data?.skillGap ||
    !Array.isArray(data.roadmap) ||
    data.roadmap.length === 0 ||
    !Array.isArray(data.projects) ||
    data.projects.length === 0
  ) {
    throw new Error(PREPOS_MESSAGES.incompletePlanError);
  }

  return data as GeneratePlanResponse;
}

/**
 * Calls the backend `/api/prepos/checkin` route and validates the returned proposal.
 */
export async function requestWeeklyCheckIn(
  requestBody: WeeklyCheckInRequest,
  timeoutMs = CLIENT_REQUEST_TIMEOUT_MS
): Promise<CheckInResponse> {
  const data = await postJsonWithTimeout<Partial<CheckInResponse>>(
    '/api/prepos/checkin',
    requestBody,
    PREPOS_MESSAGES.checkInUnavailableError,
    PREPOS_MESSAGES.checkInTimeoutError,
    timeoutMs
  );

  if (!data?.proposal || !Array.isArray(data.proposal.proposedTasks)) {
    throw new Error(PREPOS_MESSAGES.checkInUnavailableError);
  }

  return data as CheckInResponse;
}
