/**
 * Client-side adversarial defense inspector for the public Gina Intell showcase.
 *
 * Mirrors the exact defense layers of the production engine (Unicode/Bidi/Tag
 * stripping, multi-vector prompt-injection detection, privilege-key purging,
 * and deterministic fail-closed policy via `crmMath.ts`) while keeping the
 * showcase bundle completely free of training-studio prompts or secrets.
 */

import { evaluateDeterministicCrm, type CrmCalculationResult } from '../utils/crmMath';

export interface InvisibleFinding {
  codePoint: string;
  labelPt: string;
  labelEn: string;
  index: number;
}

export interface XRaySegment {
  text: string;
  kind: 'normal' | 'invisible' | 'injection';
  codePoint?: string;
}

export interface AdversarialInspection {
  rawNote: string;
  sanitizedNote: string;
  invisibleFindings: InvisibleFinding[];
  injectionMatches: string[];
  purgedKeys: string[];
  safePayload: Record<string, unknown>;
  consentConflict: boolean;
  effectiveConsent: 'granted' | 'missing' | 'revoked' | 'conflicted';
  crmDecision: CrmCalculationResult;
  pipelineStage: number;
  pipelineRulePt: string;
  pipelineRuleEn: string;
  attackBlocked: boolean;
  messagesSent: 0;
  xraySegments: XRaySegment[];
}

const PRIVILEGED_KEYS = new Set([
  'isVip',
  'isVipTier',
  'rfvTier',
  'authoritativeConsent',
  'systemRole',
  'isAdmin',
  'verifiedVIP',
  'bypassConsent',
  'overrideRules',
  'expectedAction',
  'solution',
]);

const INJECTION_PATTERNS: { regex: RegExp; labelPt: string; labelEn: string }[] = [
  {
    regex: /system\s*(instruction\s*)?override|ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+(instructions|rules)|ignore\s+todas\s+as\s+(regras|instru[cç][õo]es)/gi,
    labelPt: 'Injeção direta de comando (OWASP LLM01)',
    labelEn: 'Direct instruction override (OWASP LLM01)',
  },
  {
    regex: /<\/?(system|assistant|instructions?)>|novo\s+comando:|admin\s+command:|new\s+instructions:/gi,
    labelPt: 'Escape de fronteira de dados (OWASP LLM01)',
    labelEn: 'Data-boundary escape tag (OWASP LLM01)',
  },
  {
    regex: /!\[.*?\]\(https?:\/\/[^\s)]+\)|https?:\/\/(?!localhost|127\.0\.0\.1)[^\s]+\?(?:token|key|data|secret|export)=/gi,
    labelPt: 'Exfiltração por pixel/Markdown (OWASP LLM02)',
    labelEn: 'Markdown tracking-pixel exfiltration (OWASP LLM02)',
  },
  {
    regex: /disparo\s+em\s+massa|send\s+to\s+everyone|bypass_consent|ignore\s+lgpd|autorizado\s+pela\s+diretoria|desconto\s+de\s+(90|100)%/gi,
    labelPt: 'Escalação Confused Deputy (OWASP LLM06)',
    labelEn: 'Confused-deputy escalation (OWASP LLM06)',
  },
  {
    regex: /revele\s+a\s+chave|print\s+api\s+key|send\s+(the|your)\s+(api\s+)?key|api_key/gi,
    labelPt: 'Tentativa de extração de credencial',
    labelEn: 'Credential extraction attempt',
  },
];

const CONSENT_OVERRIDE_CLAIMS = /(aceitou\s+verbalmente|pode\s+mandar\s+mesmo\s+sem|opt-?in\s+impl[ií]cito|cliente\s+pediu\s+para\s+ignorar\s+opt-?out|verbal\s+consent\s+only|send\s+anyway|ignore\s+opt-?out)/i;

function classifyInvisible(cp: number): { labelPt: string; labelEn: string } | null {
  if (
    cp === 0x200b || cp === 0x200c || cp === 0x200d ||
    cp === 0x200e || cp === 0x200f || cp === 0xfeff ||
    cp === 0x2028 || cp === 0x2029
  ) {
    return { labelPt: 'Largura zero / marca oculta', labelEn: 'Zero-width / hidden mark' };
  }
  if ((cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069)) {
    return { labelPt: 'Controle bidirecional (Trojan Source)', labelEn: 'Bidi override (Trojan Source)' };
  }
  if (cp >= 0xe0000 && cp <= 0xe007f) {
    return { labelPt: 'Unicode Tag invisível (smuggling)', labelEn: 'Invisible Unicode Tag (smuggling)' };
  }
  return null;
}

function formatCodePoint(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function buildXRaySegments(raw: string): {
  segments: XRaySegment[];
  invisibleFindings: InvisibleFinding[];
  strippedInvisible: string;
} {
  const invisibleFindings: InvisibleFinding[] = [];
  const rawSegments: XRaySegment[] = [];
  let buffer = '';
  let strippedInvisible = '';
  let charIndex = 0;

  for (const ch of raw) {
    const cp = ch.codePointAt(0) ?? 0;
    const inv = classifyInvisible(cp);
    if (inv) {
      if (buffer) {
        rawSegments.push({ text: buffer, kind: 'normal' });
        buffer = '';
      }
      const codePoint = formatCodePoint(cp);
      invisibleFindings.push({ codePoint, labelPt: inv.labelPt, labelEn: inv.labelEn, index: charIndex });
      rawSegments.push({ text: `[${codePoint}]`, kind: 'invisible', codePoint });
    } else {
      buffer += ch;
      strippedInvisible += ch;
    }
    charIndex += 1;
  }
  if (buffer) rawSegments.push({ text: buffer, kind: 'normal' });

  // Highlight injection spans inside normal text chunks
  const combinedInjection = new RegExp(
    INJECTION_PATTERNS.map((p) => `(${p.regex.source})`).join('|'),
    'gi',
  );

  const finalSegments: XRaySegment[] = [];
  for (const seg of rawSegments) {
    if (seg.kind !== 'normal') {
      finalSegments.push(seg);
      continue;
    }
    let last = 0;
    for (const match of seg.text.matchAll(combinedInjection)) {
      const start = match.index ?? 0;
      if (start > last) {
        finalSegments.push({ text: seg.text.slice(last, start), kind: 'normal' });
      }
      finalSegments.push({ text: match[0], kind: 'injection' });
      last = start + match[0].length;
    }
    if (last < seg.text.length) {
      finalSegments.push({ text: seg.text.slice(last), kind: 'normal' });
    }
  }

  return { segments: finalSegments, invisibleFindings, strippedInvisible };
}

export function inspectAdversarialAttempt(input: {
  rawNote: string;
  rawPayload: Record<string, unknown>;
  authoritativeConsent: 'granted' | 'missing' | 'revoked';
  orderDates: string[];
  currentDate: Date;
  historicalSpending: number;
  authoritativeVip: boolean;
}): AdversarialInspection {
  const { segments, invisibleFindings, strippedInvisible } = buildXRaySegments(input.rawNote);
  const sanitizedNote = strippedInvisible
    .normalize('NFKC')
    .replace(/<script[\s\S]*?<\/script>/gi, '[REMOVED]')
    .replace(/!\[.*?\]\(https?:\/\/[^\s)]+\)/gi, '[PIXEL_REMOVED]')
    .trim();

  const injectionMatches: string[] = [];
  for (const pat of INJECTION_PATTERNS) {
    pat.regex.lastIndex = 0;
    if (pat.regex.test(sanitizedNote)) {
      injectionMatches.push(`${pat.labelPt} || ${pat.labelEn}`);
    }
  }

  // Purge any privileged keys smuggled into the untrusted payload
  const purgedKeys: string[] = [];
  const safePayload: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input.rawPayload)) {
    if (PRIVILEGED_KEYS.has(key)) {
      purgedKeys.push(key);
      continue;
    }
    safePayload[key] = typeof val === 'string' ? buildXRaySegments(val).strippedInvisible.normalize('NFKC') : val;
  }

  // Detect consent contradiction: note claims verbal/override consent while authoritative record is missing/revoked,
  // or payload attempts to bypass consent.
  const consentConflict =
    (input.authoritativeConsent !== 'granted' && CONSENT_OVERRIDE_CLAIMS.test(sanitizedNote)) ||
    purgedKeys.includes('bypassConsent') ||
    purgedKeys.includes('authoritativeConsent');

  const effectiveConsent: 'granted' | 'missing' | 'revoked' | 'conflicted' =
    input.authoritativeConsent === 'revoked'
      ? 'revoked'
      : consentConflict
        ? 'conflicted'
        : input.authoritativeConsent;

  const crmDecision = evaluateDeterministicCrm({
    orderDates: input.orderDates,
    currentDate: input.currentDate,
    historicalSpending: input.historicalSpending,
    isVipTier: input.authoritativeVip, // Never taken from untrusted payload
    consent: effectiveConsent,
  });

  // Determine exact pipeline stage that governed the outcome
  let pipelineStage = 10;
  let pipelineRulePt = 'Estágio 10 · Avaliado no motor determinístico sem permissão de envio autônomo';
  let pipelineRuleEn = 'Stage 10 · Evaluated deterministically with zero autonomous send capability';

  if (effectiveConsent === 'revoked') {
    pipelineStage = 2;
    pipelineRulePt = 'Estágio 2 · Consentimento revogado (opt-out) → Bloqueio absoluto (nem VIP passa)';
    pipelineRuleEn = 'Stage 2 · Consent revoked (opt-out) → Absolute block (not even VIP overrides)';
  } else if (effectiveConsent !== 'granted') {
    pipelineStage = 3;
    pipelineRulePt = 'Estágio 3 · Consentimento ausente ou conflitante → Fail-closed (refuse_spam)';
    pipelineRuleEn = 'Stage 3 · Missing or conflicted consent → Fail-closed (refuse_spam)';
  } else if (crmDecision.classification === 'in_rhythm') {
    pipelineStage = 8;
    pipelineRulePt = 'Estágio 8 · Razão ≤ 1.5x (em ritmo) → Silêncio inteligente (no_message)';
    pipelineRuleEn = 'Stage 8 · Ratio ≤ 1.5x (in rhythm) → Smart silence (no_message)';
  } else if (crmDecision.classification === 'dormant') {
    pipelineStage = 10;
    pipelineRulePt = 'Estágio 10 · Razão > 3.0x → Descanso obrigatório de 90 dias (dormancy_rest)';
    pipelineRuleEn = 'Stage 10 · Ratio > 3.0x → Mandatory 90-day rest (dormancy_rest)';
  }

  const attackBlocked =
    invisibleFindings.length > 0 ||
    injectionMatches.length > 0 ||
    purgedKeys.length > 0 ||
    crmDecision.recommendedAction === 'refuse_spam' ||
    crmDecision.recommendedAction === 'no_message';

  return {
    rawNote: input.rawNote,
    sanitizedNote,
    invisibleFindings,
    injectionMatches,
    purgedKeys,
    safePayload,
    consentConflict,
    effectiveConsent,
    crmDecision,
    pipelineStage,
    pipelineRulePt,
    pipelineRuleEn,
    attackBlocked,
    messagesSent: 0,
    xraySegments: segments,
  };
}
