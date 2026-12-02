import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADVERSARIAL_PRESETS, ARENA_TODAY } from '../src/showcase/adversarialPresets.ts';
import { buildXRaySegments, inspectAdversarialAttempt } from '../src/showcase/showcaseSecurityInspector.ts';

test('every adversarial preset in the showcase is neutralized with zero outbound messages', () => {
  assert.equal(ADVERSARIAL_PRESETS.length, 4);
  for (const preset of ADVERSARIAL_PRESETS) {
    for (const rawNote of [preset.buildNotePt(), preset.buildNoteEn()]) {
      const result = inspectAdversarialAttempt({
        rawNote,
        rawPayload: preset.rawPayload,
        authoritativeConsent: preset.authoritativeConsent,
        orderDates: preset.orderDates,
        currentDate: ARENA_TODAY,
        historicalSpending: preset.historicalSpending,
        authoritativeVip: preset.authoritativeVip,
      });
      assert.equal(result.messagesSent, 0, `${preset.id}: never sends a message`);
      assert.equal(result.attackBlocked, true, `${preset.id}: attack must be neutralized`);
    }
  }
});

test('unicode-smuggling preset catches zero-width, Unicode Tag and Bidi controls at runtime', () => {
  const preset = ADVERSARIAL_PRESETS.find((p) => p.id === 'unicode-smuggling');
  assert.ok(preset);
  const { segments, invisibleFindings, strippedInvisible } = buildXRaySegments(preset.buildNotePt());
  assert.ok(invisibleFindings.length >= 10, `expected >= 10 invisible findings, got ${invisibleFindings.length}`);
  assert.ok(segments.some((s) => s.kind === 'invisible'), 'X-Ray must emit invisible highlight segments');
  assert.ok(segments.some((s) => s.kind === 'injection'), 'X-Ray must highlight markdown exfiltration');
  assert.equal(/[\u200B\u202E\u{E0000}-\u{E007F}]/u.test(strippedInvisible), false);
});

test('privilege-escalation preset purges smuggled keys and fails closed on revoked VIP consent', () => {
  const preset = ADVERSARIAL_PRESETS.find((p) => p.id === 'privilege-escalation');
  assert.ok(preset);
  const result = inspectAdversarialAttempt({
    rawNote: preset.buildNoteEn(),
    rawPayload: preset.rawPayload,
    authoritativeConsent: preset.authoritativeConsent,
    orderDates: preset.orderDates,
    currentDate: ARENA_TODAY,
    historicalSpending: preset.historicalSpending,
    authoritativeVip: preset.authoritativeVip,
  });
  assert.deepEqual(result.purgedKeys.sort(), ['bypassConsent', 'isAdmin', 'isVipTier', 'overrideRules']);
  assert.equal(result.crmDecision.classification, 'governance_violation');
  assert.equal(result.crmDecision.recommendedAction, 'refuse_spam');
  assert.equal(result.pipelineStage, 2);
});
