import { describe, expect, it } from 'vitest';
import {
  callWithRetryAndFallback,
  FALLBACK_GEMINI_FLASH_MODEL,
  is503Error,
  isModelUnavailableError,
  isTimeoutError,
  PRIMARY_GEMINI_FLASH_MODEL,
} from './geminiRetry.ts';

describe('geminiRetry error classifiers', () => {
  it('detects 503, 429 quota, 404, and timeout errors without masking auth failures', () => {
    expect(is503Error({ status: 503 })).toBe(true);
    expect(is503Error({ code: 503 })).toBe(true);
    expect(is503Error(new Error('503 Service Unavailable'))).toBe(true);
    expect(is503Error({ error: { status: 'UNAVAILABLE' } })).toBe(true);
    expect(is503Error({ status: 400, message: 'Bad request' })).toBe(false);
    expect(is503Error('503 model is overloaded')).toBe(true);

    expect(isTimeoutError({ status: 504 })).toBe(true);
    expect(isTimeoutError({ statusCode: 408 })).toBe(true);
    expect(isTimeoutError(Object.assign(new Error('aborted'), { name: 'AbortError' }))).toBe(true);

    expect(isModelUnavailableError({ status: 429, message: 'RESOURCE_EXHAUSTED' })).toBe(true);
    expect(isModelUnavailableError({ status: 404, message: 'NOT_FOUND' })).toBe(true);
    expect(isModelUnavailableError({ status: 504, message: 'DEADLINE_EXCEEDED' })).toBe(true);
    expect(isModelUnavailableError({ status: 403, message: 'PERMISSION_DENIED' })).toBe(false);
    expect(isModelUnavailableError({ message: 'API_KEY_INVALID' })).toBe(false);
  });
});

describe('callWithRetryAndFallback', () => {
  it('retries after 2s, 4s, 8s on 503 then falls back to another Flash model', async () => {
    const recordedDelays: number[] = [];
    const calledModels: string[] = [];

    const result = await callWithRetryAndFallback({
      fallbackModels: [FALLBACK_GEMINI_FLASH_MODEL],
      sleep: async (ms) => {
        recordedDelays.push(ms);
      },
      execute: async (model) => {
        calledModels.push(model);
        if (model === PRIMARY_GEMINI_FLASH_MODEL) {
          const err = new Error('503 Service Unavailable') as Error & { status: number };
          err.status = 503;
          throw err;
        }
        return { ok: true, model };
      },
    });

    expect(recordedDelays).toEqual([2000, 4000, 8000]);
    expect(calledModels).toEqual([
      PRIMARY_GEMINI_FLASH_MODEL,
      PRIMARY_GEMINI_FLASH_MODEL,
      PRIMARY_GEMINI_FLASH_MODEL,
      PRIMARY_GEMINI_FLASH_MODEL,
      FALLBACK_GEMINI_FLASH_MODEL,
    ]);
    expect(result.modelUsed).toBe(FALLBACK_GEMINI_FLASH_MODEL);
    expect(result.usedFallbackModel).toBe(true);
    expect(result.retriedCount).toBe(3);
    expect(result.data).toEqual({ ok: true, model: FALLBACK_GEMINI_FLASH_MODEL });
  });

  it('immediately fails over on 429 quota or 404 and cascades through fallback models', async () => {
    const recordedDelays: number[] = [];
    const calledModels: string[] = [];

    const result = await callWithRetryAndFallback({
      fallbackModels: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'],
      sleep: async (ms) => {
        recordedDelays.push(ms);
      },
      execute: async (model) => {
        calledModels.push(model);
        if (model === PRIMARY_GEMINI_FLASH_MODEL) {
          const err = new Error('Quota exceeded RESOURCE_EXHAUSTED') as Error & { status: number };
          err.status = 429;
          throw err;
        }
        if (model === 'gemini-3.1-flash-lite') {
          const err = new Error('503 UNAVAILABLE') as Error & { status: number };
          err.status = 503;
          throw err;
        }
        return { ok: true, model };
      },
    });

    expect(recordedDelays).toEqual([]);
    expect(calledModels).toEqual([
      PRIMARY_GEMINI_FLASH_MODEL,
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
    ]);
    expect(result.modelUsed).toBe('gemini-3.5-flash-lite');
    expect(result.usedFallbackModel).toBe(true);
  });

  it('does not retry or fall back on invalid-request or permission errors', async () => {
    const recordedDelays: number[] = [];
    let calls = 0;

    await expect(
      callWithRetryAndFallback({
        sleep: async (ms) => {
          recordedDelays.push(ms);
        },
        execute: async () => {
          calls += 1;
          const err = new Error('PERMISSION_DENIED') as Error & { status: number };
          err.status = 403;
          throw err;
        },
      })
    ).rejects.toThrow(/PERMISSION_DENIED/);

    expect(calls).toBe(1);
    expect(recordedDelays).toEqual([]);
  });

  it('aborts hung attempt after attemptTimeoutMs and fails over cleanly', async () => {
    const calledModels: string[] = [];

    const result = await callWithRetryAndFallback({
      fallbackModels: ['gemini-3.5-flash-lite'],
      attemptTimeoutMs: 40,
      totalTimeoutMs: 500,
      execute: async (model, _idx, signal) => {
        calledModels.push(model);
        if (model === PRIMARY_GEMINI_FLASH_MODEL) {
          await new Promise((resolve) => setTimeout(resolve, 200));
          if (signal?.aborted) throw new Error('Aborted');
        }
        return { ok: true, model };
      },
    });

    expect(calledModels).toEqual([PRIMARY_GEMINI_FLASH_MODEL, 'gemini-3.5-flash-lite']);
    expect(result.modelUsed).toBe('gemini-3.5-flash-lite');
  });

  it('throws friendly 504 error when totalTimeoutMs budget is exhausted', async () => {
    await expect(
      callWithRetryAndFallback({
        fallbackModels: ['gemini-3.5-flash-lite'],
        attemptTimeoutMs: 40,
        totalTimeoutMs: 60,
        execute: async () => {
          await new Promise((resolve) => setTimeout(resolve, 200));
          return { ok: true };
        },
      })
    ).rejects.toThrow(/longer than 60 seconds/);
  });

  it('skips sleep and falls back immediately when remaining budget is too tight for retry delay', async () => {
    let clock = 0;
    const sleeps: number[] = [];

    const res = await callWithRetryAndFallback({
      fallbackModels: ['gemini-3.5-flash-lite'],
      retryDelaysMs: [2000, 4000, 8000],
      totalTimeoutMs: 3500,
      now: () => clock,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      execute: async (model) => {
        if (model === PRIMARY_GEMINI_FLASH_MODEL) {
          clock += 200;
          throw Object.assign(new Error('503'), { status: 503 });
        }
        return 'ok';
      },
    });

    expect(sleeps).toEqual([]);
    expect(res.modelUsed).toBe('gemini-3.5-flash-lite');
  });

  it('rethrows non-retryable fallback errors and total timeout inside fallback loop', async () => {
    await expect(
      callWithRetryAndFallback({
        fallbackModel: 'gemini-3.5-flash-lite',
        retryDelaysMs: [],
        execute: async (model) => {
          if (model === PRIMARY_GEMINI_FLASH_MODEL) {
            throw Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
          }
          throw Object.assign(new Error('INVALID_ARGUMENT'), { status: 400 });
        },
      })
    ).rejects.toThrow(/INVALID_ARGUMENT/);

    let clock = 0;
    await expect(
      callWithRetryAndFallback({
        fallbackModels: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'],
        retryDelaysMs: [],
        totalTimeoutMs: 1000,
        now: () => clock,
        execute: async () => {
          clock += 600;
          throw Object.assign(new Error('503'), { status: 503 });
        },
      })
    ).rejects.toThrow(/longer than 60 seconds/);

    await expect(
      callWithRetryAndFallback({
        fallbackModels: [PRIMARY_GEMINI_FLASH_MODEL, 'gemini-3.5-flash-lite'],
        retryDelaysMs: [],
        execute: async () => {
          throw Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
        },
      })
    ).rejects.toThrow(/RESOURCE_EXHAUSTED/);
  });
});
