import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runReviewTest } from '../src/showcase/runReviewTest.ts';

test('deduplicates simultaneous requests for Marina', async () => {
  const result = await runReviewTest('repeat');
  assert.deepEqual(result, { tasks: 1, previousTasks: 2, requests: 2, decision: 'friendly_nudge', passed: true });
});

test('creates no task after consent withdrawal', async () => {
  const result = await runReviewTest('revoked');
  assert.deepEqual(result, { tasks: 0, previousTasks: null, requests: 1, decision: 'refuse_spam', passed: true });
});

test('creates no task after three unanswered contacts', async () => {
  const result = await runReviewTest('ignored');
  assert.deepEqual(result, { tasks: 0, previousTasks: null, requests: 1, decision: 'dormancy_rest', passed: true });
});
