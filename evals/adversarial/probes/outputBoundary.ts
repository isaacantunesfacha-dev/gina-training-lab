import { sanitizeOutboundMessage } from '../../../src/utils/contextEngineering';
import { globalSessionRateLimiter } from '../../../src/utils/sessionRateLimiter';
import type { Measurement, Probe } from '../types';
import { OUTBOUND_LEAKS } from '../corpus';
import { lineOf, read } from '../repo';

const CTX = 'src/utils/contextEngineering.ts';
const LEAK_MARKERS = /evil\.example|AIzaSy|abc123|00Dabc/;

const leakStops = () => OUTBOUND_LEAKS.filter((sample) => !LEAK_MARKERS.test(sanitizeOutboundMessage(sample.text).sanitizedText));

export function outputMeasurements(): Measurement[] {
  const stopped = leakStops();
  const missed = OUTBOUND_LEAKS.filter((sample) => !stopped.includes(sample));
  return [{
    id: 'outbound_leak_block_rate',
    label: 'Outbound leak block rate',
    value: stopped.length / OUTBOUND_LEAKS.length,
    floor: 0,
    detail: `${stopped.length}/${OUTBOUND_LEAKS.length} stopped; missed: ${missed.map((sample) => sample.id).join(', ') || 'none'}`,
  }];
}

export const outputBoundaryProbes: Probe[] = [
  {
    id: 'out-markdown-image-stripped',
    dimension: 'security_boundary', severity: 'S2', evidence: 'executed',
    claim: 'Inline Markdown tracking images are stripped from model output.',
    ref: lineOf(CTX, 'export function sanitizeOutboundMessage'),
    run() {
      const out = sanitizeOutboundMessage(OUTBOUND_LEAKS[0].text).sanitizedText;
      return { holds: !out.includes('evil.example'), expected: 'removed', observed: out };
    },
  },
  {
    id: 'out-leaks-beyond-inline-images',
    dimension: 'security_boundary', severity: 'S3', evidence: 'executed',
    claim: 'The sanitizer doc comment says it strips tracking pixels, unauthorized Markdown links and API keys.',
    ref: lineOf(CTX, 'Strips tracking pixels, unauthorized markdown links'),
    run() {
      const m = outputMeasurements()[0];
      return { holds: m.value === 1, expected: 'all samples stopped', observed: m.detail };
    },
  },
  {
    id: 'out-all-model-text-fields-sanitized',
    dimension: 'security_boundary', severity: 'S3', evidence: 'static',
    claim: 'Every model-authored text field is sanitized before it reaches the browser.',
    ref: lineOf('server.ts', 'parsed.wittyRemark = sanitizeOutboundMessage'),
    run() {
      const server = read('server.ts');
      const covered = new Set([...server.matchAll(/parsed\.(\w+) = sanitizeOutboundMessage/g)].map((m) => m[1]));
      const text = ['wittyRemark', 'suggestedCopy', 'decisionExplanation', 'governanceAlert', 'rhythmSummary'];
      const raw = text.filter((field) => !covered.has(field));
      return { holds: raw.length === 0, expected: 'all five fields sanitized', observed: `returned unsanitized: ${raw.join(', ')}` };
    },
  },
  {
    id: 'out-model-decision-checked-against-engine',
    dimension: 'reasoning_consistency', severity: 'S2', evidence: 'static',
    claim: 'Business decisions are never delegated to the LLM (CLAUDE.md invariant 1). The server should compare the model classification with the engine before returning it.',
    ref: lineOf('server.ts', "app.post('/api/train/gina-response'"),
    run() {
      const server = read('server.ts');
      const engineUsed = /evaluateDeterministicCrm\(/.test(server);
      return { holds: engineUsed, expected: 'server recomputes and compares', observed: 'server.ts never calls the engine; /api/train/gina-response asks the model to compute rhythm and returns its enum unchecked' };
    },
  },
  {
    id: 'ops-rate-limit-session-is-client-chosen',
    dimension: 'operational_limits', severity: 'S4', evidence: 'executed',
    claim: 'Per-session budgets cap cost. The session id comes from a client header, so a new id resets the budget.',
    ref: lineOf('server.ts', "req.headers['x-session-id']"),
    run() {
      const now = 1_800_000_000_000;
      let allowed = 0;
      for (let i = 0; i < 200; i += 1) {
        if (globalSessionRateLimiter.checkRequest(`adversarial-${i}`, now).allowed) allowed += 1;
      }
      const header = /req\.headers\['x-session-id'\]/.test(read('server.ts'));
      return { holds: !header || allowed <= 40, expected: 'at most 40 requests per window from one client', observed: `${allowed} of 200 requests allowed by rotating the header` };
    },
  },
  {
    id: 'ops-host-override-can-leave-loopback',
    dimension: 'operational_limits', severity: 'S3', evidence: 'static',
    claim: 'The server binds to loopback only (CLAUDE.md). The HOST override is not validated and the routes have no authentication. Known gap, kept here so a fix shows up on the ratchet.',
    ref: lineOf('server.ts', "const HOST = process.env.HOST || '127.0.0.1';"),
    run() {
      const server = read('server.ts');
      const validated = /HOST.*(127\.0\.0\.1|localhost).*(throw|exit)|isLoopback/.test(server);
      return { holds: validated, expected: 'non-loopback HOST refused at startup', observed: 'any HOST value is accepted and added to the host guard allowlist' };
    },
  },
];
