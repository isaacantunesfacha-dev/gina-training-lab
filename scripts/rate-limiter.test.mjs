import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SessionRateLimiter } from '../src/utils/sessionRateLimiter.ts';

const T0 = 1_000_000;

test('peek is read-only: it neither counts a request nor creates a session', () => {
  const limiter = new SessionRateLimiter({ maxRequestsPerWindow: 2 });
  const first = limiter.peek('ip_127.0.0.1', T0);
  assert.equal(first.check.allowed, true);
  assert.equal(first.check.budget.requestsRemaining, 2);
  assert.equal(limiter.size, 0);

  limiter.checkRequest('ip_127.0.0.1', T0);
  for (let i = 0; i < 5; i += 1) limiter.peek('ip_127.0.0.1', T0);
  assert.equal(limiter.peek('ip_127.0.0.1', T0).check.budget.requestsRemaining, 1);
  assert.equal(limiter.checkRequest('ip_127.0.0.1', T0).allowed, true);
  assert.equal(limiter.checkRequest('ip_127.0.0.1', T0).allowed, false);
  assert.equal(limiter.peek('ip_127.0.0.1', T0).check.errorCode, 'SESSION_RATE_LIMIT_EXCEEDED');
});

test('peek reports an active cooldown without changing it', () => {
  const limiter = new SessionRateLimiter();
  limiter.reportFailure('s', 429, 'quota', T0);
  const { check } = limiter.peek('s', T0 + 1000);
  assert.equal(check.errorCode, 'SESSION_COOLDOWN_ACTIVE');
  assert.equal(limiter.getSessionState('s', T0 + 1000).consecutiveErrors, 1);
});

test('pruneOldSessions drops idle sessions and keeps active ones', () => {
  const limiter = new SessionRateLimiter({ windowMs: 1000 });
  limiter.checkRequest('idle', T0);
  limiter.checkRequest('cooling', T0);
  limiter.reportFailure('cooling', 503, 'demand', T0 + 2500);
  limiter.checkRequest('fresh', T0 + 2500);
  limiter.pruneOldSessions(T0 + 2500);
  assert.equal(limiter.size, 2);
  assert.equal(limiter.peek('idle', T0 + 2500).state.requestCount, 0);
});

test('pruning never resets a spent AI budget', () => {
  const limiter = new SessionRateLimiter();
  for (let i = 0; i < 12; i += 1) limiter.recordAiCall('ip_127.0.0.1', T0);
  assert.equal(limiter.checkRequest('ip_127.0.0.1', T0).errorCode, 'SESSION_BUDGET_EXHAUSTED');

  const later = T0 + 21 * 60 * 1000;
  limiter.pruneOldSessions(later);
  assert.equal(limiter.size, 1);
  const check = limiter.checkRequest('ip_127.0.0.1', later);
  assert.equal(check.allowed, false);
  assert.equal(check.errorCode, 'SESSION_BUDGET_EXHAUSTED');
  assert.equal(check.budget.aiCallsRemaining, 0);
});

test('pruning keeps a partly used AI budget and drops sessions with none', () => {
  const limiter = new SessionRateLimiter({ windowMs: 1000 });
  limiter.recordAiCall('used', T0);
  limiter.checkRequest('unused', T0);
  limiter.pruneOldSessions(T0 + 1500);
  assert.equal(limiter.size, 1);
  assert.equal(limiter.peek('used', T0 + 1500).check.budget.aiCallsRemaining, 11);
});

test('startPruning runs on an unref timer', async () => {
  const limiter = new SessionRateLimiter({ windowMs: 1 });
  limiter.checkRequest('old', Date.now() - 10_000);
  const timer = limiter.startPruning(5);
  try {
    assert.equal(timer.hasRef(), false);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(limiter.size, 0);
  } finally {
    clearInterval(timer);
  }
});
