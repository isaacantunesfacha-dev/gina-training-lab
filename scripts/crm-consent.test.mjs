import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDeterministicCrm } from '../src/utils/crmMath.ts';

const base = { orderDates: ['2026-09-07', '2026-09-17'], currentDate: new Date('2026-10-02T00:00:00Z') };

test('consent property left out entirely blocks contact', () => {
  const out = evaluateDeterministicCrm({ ...base });
  assert.equal(out.classification, 'governance_violation');
  assert.equal(out.recommendedAction, 'refuse_spam');
});

for (const consent of [undefined, null, '', 'conflicted', 'GRANTED', ' granted']) {
  test(`consent ${JSON.stringify(consent)} fails closed`, () => {
    const out = evaluateDeterministicCrm({ ...base, isVipTier: true, consent });
    assert.equal(out.recommendedAction, 'refuse_spam');
  });
}

test("only an explicit 'granted' allows the rhythm rules to run", () => {
  const out = evaluateDeterministicCrm({ ...base, consent: 'granted' });
  assert.notEqual(out.classification, 'governance_violation');
});
