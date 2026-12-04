// @vitest-environment node
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_PROJECTS,
  DEMO_ROADMAP,
  DEMO_SKILL_GAP,
  DEMO_STUDENT_PROFILE,
} from '../data/demoStudent.ts';
import { createApiApp } from './app.ts';
import { getRateLimitClientKey } from './security.ts';

describe('PrepOS Express API routes, security headers, and rate limiting', () => {
  it('GET /api/health returns ok and secure HTTP headers without blocking iframe embedding', async () => {
    const { app } = createApiApp({ isProduction: true });
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-frame-options']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['strict-transport-security']).toBeUndefined();

    // When terminated over HTTPS behind Cloud Run proxy, Strict-Transport-Security is included
    const httpsRes = await request(app).get('/api/health').set('X-Forwarded-Proto', 'https');
    expect(httpsRes.headers['strict-transport-security']).toBe(
      'max-age=31536000; includeSubDomains'
    );
  });

  it('POST /api/prepos/generate validates inputs and returns generated plan on success', async () => {
    const generatePlan = vi.fn().mockResolvedValue({
      skillGap: DEMO_SKILL_GAP,
      roadmap: DEMO_ROADMAP,
      projects: DEMO_PROJECTS,
      modelUsed: 'gemini-4-hydrogen',
    });

    const { app } = createApiApp({ generatePlan });

    const invalidRes = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: { ...DEMO_STUDENT_PROFILE, targetCompanies: [] } });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error).toContain('target product company');
    expect(generatePlan).not.toHaveBeenCalled();

    const validRes = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(validRes.status).toBe(200);
    expect(validRes.body.modelUsed).toBe('gemini-4-hydrogen');
    expect(generatePlan).toHaveBeenCalledTimes(1);
  });

  it('POST /api/prepos/generate handles 503, 504, and 500 service failures cleanly', async () => {
    const generatePlan = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('503 Service Unavailable'), { status: 503 }))
      .mockRejectedValueOnce(Object.assign(new Error('Timeout'), { status: 504 }))
      .mockRejectedValueOnce(new Error('{"error":"internal raw json"}'));

    const { app } = createApiApp({ generatePlan });

    const res503 = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(res503.status).toBe(503);

    const res504 = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(res504.status).toBe(504);

    const res500 = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(res500.status).toBe(500);
    expect(res500.body.error).not.toContain('{');
  });

  it('POST /api/prepos/checkin validates inputs and handles success and error paths', async () => {
    const runCheckIn = vi.fn().mockResolvedValue({
      proposal: {
        reviewedWeek: 1,
        targetWeek: 2,
        summary: 'Updated Week 2',
        changesExplanation: ['Carried over 1 task'],
        proposedTheme: 'Theme',
        proposedGoal: 'Goal',
        proposedTasks: DEMO_ROADMAP[1].tasks,
        createdAt: '2026-12-03T00:00:00.000Z',
        status: 'pending',
      },
      modelUsed: 'gemini-4-hydrogen',
    });

    const { app } = createApiApp({ runCheckIn });

    const invalidRes = await request(app).post('/api/prepos/checkin').send({ reviewedWeek: 1 });
    expect(invalidRes.status).toBe(400);

    const validRes = await request(app)
      .post('/api/prepos/checkin')
      .send({
        profile: DEMO_STUDENT_PROFILE,
        reviewedWeek: 1,
        doneTasks: [DEMO_ROADMAP[0].tasks[0]],
        missedTasks: DEMO_ROADMAP[0].tasks.slice(1),
        currentNextWeek: DEMO_ROADMAP[1],
        studentNote: 'Busy week',
      });
    expect(validRes.status).toBe(200);
    expect(validRes.body.proposal.targetWeek).toBe(2);

    runCheckIn.mockRejectedValueOnce(
      Object.assign(new Error('Service Unavailable'), { status: 503 })
    );
    const errRes = await request(app).post('/api/prepos/checkin').send({
      profile: DEMO_STUDENT_PROFILE,
      reviewedWeek: 1,
      doneTasks: [],
      missedTasks: [],
      currentNextWeek: DEMO_ROADMAP[1],
    });
    expect(errRes.status).toBe(503);
  });

  it('rejects malformed JSON (400), oversized payloads (413), and enforces rate limits (429)', async () => {
    const generatePlan = vi.fn().mockResolvedValue({
      skillGap: DEMO_SKILL_GAP,
      roadmap: DEMO_ROADMAP,
      projects: DEMO_PROJECTS,
      modelUsed: 'gemini-4-hydrogen',
    });

    const { app, resetRateLimiter } = createApiApp({
      generatePlan,
      rateLimiter: { windowMs: 60_000, maxRequests: 2 },
    });

    const malformedRes = await request(app)
      .post('/api/prepos/generate')
      .set('Content-Type', 'application/json')
      .send('{broken-json');
    expect(malformedRes.status).toBe(400);

    const hugePayload = {
      profile: {
        ...DEMO_STUDENT_PROFILE,
        projectsDone: ['X'.repeat(80_000)],
      },
    };
    const oversizedRes = await request(app).post('/api/prepos/generate').send(hugePayload);
    expect(oversizedRes.status).toBe(413);

    const r1 = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    const r2 = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    const r3 = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeTruthy();

    resetRateLimiter();
    const r4 = await request(app)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(r4.status).toBe(200);

    // Also verify window expiration using injected clock and non-production security headers
    let nowMs = 1_000_000;
    const { app: timedApp } = createApiApp({
      isProduction: false,
      generatePlan,
      rateLimiter: { windowMs: 1000, maxRequests: 1, now: () => nowMs },
    });
    const devHealth = await request(timedApp).get('/api/health');
    expect(devHealth.headers['content-security-policy']).toBeUndefined();
    expect(devHealth.headers['x-content-type-options']).toBe('nosniff');

    const t1 = await request(timedApp)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    const t2 = await request(timedApp)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(t1.status).toBe(200);
    expect(t2.status).toBe(429);

    nowMs += 1500;
    const t3 = await request(timedApp)
      .post('/api/prepos/generate')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(t3.status).toBe(200);
  });

  it('identifies distinct clients behind Cloud Run multi-hop proxies, prevents spoofing, and prunes expired buckets', async () => {
    const generatePlan = vi.fn().mockResolvedValue({
      skillGap: DEMO_SKILL_GAP,
      roadmap: DEMO_ROADMAP,
      projects: DEMO_PROJECTS,
      modelUsed: 'gemini-4-hydrogen',
    });

    let nowMs = 5_000_000;
    const { app } = createApiApp({
      generatePlan,
      rateLimiter: {
        windowMs: 60_000,
        maxRequests: 1,
        now: () => nowMs,
        maxBucketsBeforePrune: 2,
      },
    });

    // User A through Cloud Run (single hop) and then multi-hop (GFE + link-local sidecar) shares one bucket
    const userA1 = await request(app)
      .post('/api/prepos/generate')
      .set('X-Forwarded-For', '198.51.100.10')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(userA1.status).toBe(200);

    const userA2 = await request(app)
      .post('/api/prepos/generate')
      .set('X-Forwarded-For', '198.51.100.10, 169.254.1.1, 35.191.1.2')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(userA2.status).toBe(429);

    // Attacker trying to spoof leftmost X-Forwarded-For while connecting from User A IP still hits User A's bucket
    const userASpoof = await request(app)
      .post('/api/prepos/generate')
      .set('X-Forwarded-For', '8.8.8.8, 198.51.100.10, 10.0.0.2')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(userASpoof.status).toBe(429);

    // User B behind the same Cloud Run proxy has an independent rate-limit bucket
    const userB1 = await request(app)
      .post('/api/prepos/generate')
      .set('X-Forwarded-For', '203.0.113.42, 169.254.1.1, 130.211.0.5')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(userB1.status).toBe(200);

    // Advance past window and trigger pruning with a 3rd client IP
    nowMs += 70_000;
    const userC1 = await request(app)
      .post('/api/prepos/generate')
      .set('X-Forwarded-For', '192.0.2.88')
      .send({ profile: DEMO_STUDENT_PROFILE });
    expect(userC1.status).toBe(200);

    // Unit checks for IPv4-mapped IPv6 normalization and socket fallback
    expect(getRateLimitClientKey({ ip: '::ffff:198.51.100.10', socket: {} as never })).toBe(
      '198.51.100.10'
    );
    expect(
      getRateLimitClientKey({
        ip: undefined,
        socket: { remoteAddress: '::ffff:10.0.0.5' } as never,
      })
    ).toBe('10.0.0.5');
    expect(getRateLimitClientKey({ ip: '', socket: {} as never })).toBe('unknown');
  });
});
