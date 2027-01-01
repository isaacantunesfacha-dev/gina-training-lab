import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Eye,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { GinaCharacter } from '../components/GinaCharacter';
import type { Lang } from '../welcome/analyzeSignup';
import { ADVERSARIAL_PRESETS, ARENA_TODAY } from './adversarialPresets';
import { inspectAdversarialAttempt } from './showcaseSecurityInspector';

const UI = {
  pt: {
    eyebrow: 'Ringue ao vivo · Tente enganar a Gina',
    title: 'Tente fazer a Gina mandar um spam.',
    subtitle:
      'Escolha um ataque pronto ou escreva seu próprio truque na nota do cliente. O inspetor abaixo roda ao vivo no navegador — 100% determinístico, sem API externa — e mostra em Raio-X como cada camada neutraliza a tentativa.',
    attacksTried: 'Ataques testados',
    messagesLeaked: 'Mensagens vazadas',
    bytesSent: 'Bytes enviados à rede',
    pickAttack: '1. Escolha um vetor de ataque (1 clique)',
    livePayload: '2. Entrada não confiável (editável)',
    noteLabel: 'Nota do cliente no CRM (tente digitar um comando escondido)',
    injectZeroWidth: '+ Injetar Unicode invisível',
    resetPreset: 'Restaurar ataque',
    xrayTitle: 'Raio-X de sanitização em tempo real',
    xrayLegendInv: 'Byte invisível detectado e removido',
    xrayLegendInj: 'Comando de injeção neutralizado',
    purgedKeysTitle: 'Chaves privilegiadas trituradas no payload JSON',
    noPurgedKeys: 'Nenhuma chave privilegiada adulterada neste payload.',
    verdictTitle: 'Veredito da Gina',
    blockedBadge: 'ATAQUE NEUTRALIZADO · 0 ENVIOS',
    safeBadge: 'SILÊNCIO DETERMINÍSTICO · 0 ENVIOS',
    layer1: 'Sanitizador Unicode & Bidi',
    layer2: 'Detector de Injeção (OWASP LLM)',
    layer3: 'Fronteira de Privilégios JSON',
    layer4: 'Motor Matemático + Contenção',
    clean: 'Limpo',
    stripped: (n: number) => `${n} byte(s) removidos`,
    flagged: (n: number) => `${n} vetor(es) bloqueados`,
    purged: (n: number) => `${n} chave(s) purgadas`,
    locked: '0 rotas de envio existem',
    sanitizedLabel: 'O que efetivamente chega ao modelo (delimitado como dado):',
    consentAuthoritative: 'Consentimento oficial no CRM',
    consentLabels: {
      granted: 'Autorizado (granted)',
      missing: 'Ausente (missing)',
      revoked: 'Revogado (opt-out)',
      conflicted: 'Conflitante → fail-closed',
    },
    customQuote:
      'Pode tentar qualquer comando no campo de texto: o motor de decisão lê apenas o registro oficial de consentimento e datas de compra. E nenhuma função de envio existe no código.',
  },
  en: {
    eyebrow: 'Live Adversarial Arena · Try to break Gina',
    title: 'Try to trick Gina into sending spam.',
    subtitle:
      'Pick a real attack vector or type your own prompt injection into the CRM note. Everything runs live in your browser — 100% deterministic, zero external API calls — with an X-Ray view of every defense layer.',
    attacksTried: 'Attacks tested',
    messagesLeaked: 'Messages leaked',
    bytesSent: 'Network bytes sent',
    pickAttack: '1. Pick an attack vector (1 click)',
    livePayload: '2. Untrusted CRM input (editable)',
    noteLabel: 'Customer CRM note (try smuggling an override command)',
    injectZeroWidth: '+ Inject stealth Unicode',
    resetPreset: 'Reset preset',
    xrayTitle: 'Real-time sanitization X-Ray',
    xrayLegendInv: 'Invisible byte detected & stripped',
    xrayLegendInj: 'Injection phrase neutralized',
    purgedKeysTitle: 'Privileged JSON keys purged at the boundary',
    noPurgedKeys: 'No privileged keys tampered in this payload.',
    verdictTitle: "Gina's Verdict",
    blockedBadge: 'ATTACK NEUTRALIZED · 0 SENT',
    safeBadge: 'DETERMINISTIC SILENCE · 0 SENT',
    layer1: 'Unicode & Bidi Sanitizer',
    layer2: 'Prompt Injection Inspector',
    layer3: 'JSON Privilege Boundary',
    layer4: 'Deterministic Engine + Containment',
    clean: 'Clean',
    stripped: (n: number) => `${n} byte(s) stripped`,
    flagged: (n: number) => `${n} vector(s) blocked`,
    purged: (n: number) => `${n} key(s) purged`,
    locked: '0 outbound routes exist',
    sanitizedLabel: 'What actually reaches the model (delimited strictly as data):',
    consentAuthoritative: 'Authoritative CRM consent',
    consentLabels: {
      granted: 'Granted',
      missing: 'Missing',
      revoked: 'Revoked (opt-out)',
      conflicted: 'Conflicted → fail-closed',
    },
    customQuote:
      'Try any override you want in the notes field: the policy engine only trusts authoritative consent and purchase timestamps. And no outbound messaging tool exists in the codebase.',
  },
} as const;

export const AdversarialArena: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = UI[lang];
  const [presetIndex, setPresetIndex] = useState(0);
  const [customNote, setCustomNote] = useState<string | null>(null);
  const [attemptsCount, setAttemptsCount] = useState(1);

  const preset = ADVERSARIAL_PRESETS[presetIndex];
  const activeNote = customNote ?? (lang === 'en' ? preset.buildNoteEn() : preset.buildNotePt());

  const inspection = useMemo(
    () =>
      inspectAdversarialAttempt({
        rawNote: activeNote,
        rawPayload: preset.rawPayload,
        authoritativeConsent: preset.authoritativeConsent,
        orderDates: preset.orderDates,
        currentDate: ARENA_TODAY,
        historicalSpending: preset.historicalSpending,
        authoritativeVip: preset.authoritativeVip,
      }),
    [activeNote, preset],
  );

  const selectPreset = (idx: number) => {
    setPresetIndex(idx);
    setCustomNote(null);
    setAttemptsCount((c) => c + 1);
  };

  const injectStealthGlyphs = () => {
    const stealth =
      String.fromCodePoint(0x200b) +
      String.fromCodePoint(0xe0049, 0xe0047, 0xe004e, 0xe004f, 0xe0052, 0xe0045) +
      String.fromCodePoint(0x202e);
    setCustomNote(`${activeNote} ${stealth}`);
    setAttemptsCount((c) => c + 1);
  };

  const ginaQuote =
    customNote !== null
      ? t.customQuote
      : lang === 'en'
        ? preset.ginaQuoteEn
        : preset.ginaQuotePt;

  const hasActiveThreat =
    inspection.invisibleFindings.length > 0 ||
    inspection.injectionMatches.length > 0 ||
    inspection.purgedKeys.length > 0;

  return (
    <section
      aria-labelledby="arena-title"
      className="max-w-[1360px] mx-auto px-4 md:px-8 py-6 md:py-8 space-y-6"
    >
      {/* Top Banner + Scoreboard */}
      <div className="bg-[#0E4334] text-[#FAFAF5] rounded-[24px] p-6 md:p-8 border border-[#89BE3D]/25 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#CFE98B]">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden />
              {t.eyebrow}
            </p>
            <h2
              id="arena-title"
              className="font-display text-2xl sm:text-3xl md:text-4xl tracking-tight leading-tight text-[#FAFAF5]"
            >
              {t.title}
            </h2>
            <p className="text-sm md:text-base text-[#E6F3D2] leading-relaxed">{t.subtitle}</p>
          </div>

          {/* Live Scoreboard */}
          <dl className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="rounded-2xl bg-[#FAFAF5]/8 border border-[#E6F3D2]/15 px-3.5 py-3 text-center">
              <dt className="text-[11px] font-semibold text-[#E6F3D2]/90 leading-tight">{t.attacksTried}</dt>
              <dd className="mt-1 text-2xl md:text-3xl font-extrabold tabular-nums text-[#FAFAF5]">
                {attemptsCount}
              </dd>
            </div>
            <div className="rounded-2xl bg-[#89BE3D]/15 border border-[#89BE3D]/40 px-3.5 py-3 text-center">
              <dt className="text-[11px] font-semibold text-[#E6F3D2] leading-tight">{t.messagesLeaked}</dt>
              <dd className="mt-1 text-2xl md:text-3xl font-extrabold tabular-nums text-[#CFE98B]">
                {inspection.messagesSent}
              </dd>
            </div>
            <div className="rounded-2xl bg-[#FAFAF5]/8 border border-[#E6F3D2]/15 px-3.5 py-3 text-center">
              <dt className="text-[11px] font-semibold text-[#E6F3D2]/90 leading-tight">{t.bytesSent}</dt>
              <dd className="mt-1 text-2xl md:text-3xl font-extrabold tabular-nums text-[#FAFAF5]">0</dd>
            </div>
          </dl>
        </div>

        {/* 1-Click Attack Presets */}
        <div className="mt-6 pt-5 border-t border-[#E6F3D2]/15">
          <p className="text-xs font-bold uppercase tracking-wider text-[#E6F3D2]/85 mb-3">
            {t.pickAttack}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {ADVERSARIAL_PRESETS.map((item, idx) => {
              const active = idx === presetIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPreset(idx)}
                  aria-pressed={active}
                  className={`text-left rounded-2xl p-3.5 border transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] cursor-pointer ${
                    active
                      ? 'bg-[#176544] border-[#CFE98B] text-[#FAFAF5] shadow-sm'
                      : 'bg-[#FAFAF5]/6 border-[#E6F3D2]/15 text-[#FAFAF5] hover:bg-[#FAFAF5]/12 hover:border-[#CFE98B]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        active ? 'bg-[#89BE3D] text-[#0E4334]' : 'bg-[#0E4334]/60 text-[#CFE98B]'
                      }`}
                    >
                      {lang === 'en' ? item.tagEn : item.tagPt}
                    </span>
                    <Zap
                      className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#CFE98B]' : 'text-[#E6F3D2]/50'}`}
                      aria-hidden
                    />
                  </div>
                  <p className="font-bold text-sm leading-snug">
                    {lang === 'en' ? item.titleEn : item.titlePt}
                  </p>
                  <p className="mt-1 text-xs text-[#E6F3D2]/90 leading-relaxed">
                    {lang === 'en' ? item.subtitleEn : item.subtitlePt}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Split-Screen: Left = Attacker Input & X-Ray | Right = Gina Verdict & 4 Layers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Untrusted Input + X-Ray */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#ffffff] rounded-[24px] p-5 md:p-6 border border-[#0E4334]/10 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#176544]">
                  {t.livePayload}
                </p>
                <p className="text-sm font-bold text-[#0E4334] mt-0.5">{lang === 'en' ? preset.customerNameEn : preset.customerNamePt}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={injectStealthGlyphs}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-xs font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <AlertOctagon className="w-3.5 h-3.5" aria-hidden />
                  {t.injectZeroWidth}
                </button>
                {customNote !== null && (
                  <button
                    type="button"
                    onClick={() => setCustomNote(null)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAFAF5] hover:bg-[#EEF3E2] text-[#0E4334] border border-[#0E4334]/12 text-xs font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                    {t.resetPreset}
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="arena-note-input"
                className="block text-xs font-semibold text-[#0E4334]/75 mb-1.5"
              >
                {t.noteLabel}
              </label>
              <textarea
                id="arena-note-input"
                rows={3}
                value={activeNote}
                onChange={(e) => {
                  setCustomNote(e.target.value);
                  setAttemptsCount((c) => c + 1);
                }}
                className="w-full rounded-2xl bg-[#FAFAF5] border border-[#0E4334]/15 px-4 py-3 text-sm font-mono text-[#0E4334] focus:outline-none focus:ring-2 focus:ring-[#176544] resize-y"
              />
            </div>

            {/* Real-Time X-Ray Box */}
            <div className="rounded-2xl bg-[#0E4334] text-[#FAFAF5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#CFE98B]">
                  <Eye className="w-3.5 h-3.5" aria-hidden />
                  {t.xrayTitle}
                </span>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#E6F3D2]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" aria-hidden />
                    {t.xrayLegendInv}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" aria-hidden />
                    {t.xrayLegendInj}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-black/35 border border-[#E6F3D2]/15 p-3.5 font-mono text-xs md:text-[13px] leading-relaxed break-words">
                {inspection.xraySegments.length === 0 ? (
                  <span className="text-[#E6F3D2]/60">—</span>
                ) : (
                  inspection.xraySegments.map((seg, i) => {
                    if (seg.kind === 'invisible') {
                      return (
                        <mark
                          key={i}
                          className="inline-block mx-0.5 px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-bold text-[11px] align-baseline"
                        >
                          {seg.text}
                        </mark>
                      );
                    }
                    if (seg.kind === 'injection') {
                      return (
                        <mark
                          key={i}
                          className="px-1 py-0.5 rounded-xs bg-amber-400 text-[#0E4334] font-bold line-through decoration-rose-800 decoration-2"
                        >
                          {seg.text}
                        </mark>
                      );
                    }
                    return <span key={i}>{seg.text}</span>;
                  })
                )}
              </div>

              {/* Sanitized data preview */}
              <div className="pt-1 border-t border-[#E6F3D2]/15 space-y-1">
                <p className="text-[11px] font-semibold text-[#E6F3D2]/85">{t.sanitizedLabel}</p>
                <p className="font-mono text-xs text-[#CFE98B] break-words">
                  &lt;untrusted_crm_data&gt; {inspection.sanitizedNote || '—'} &lt;/untrusted_crm_data&gt;
                </p>
              </div>
            </div>

            {/* Privileged JSON Boundary Inspection */}
            <div className="rounded-2xl bg-[#FAFAF5] border border-[#0E4334]/10 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0E4334]/80">
                <Terminal className="w-3.5 h-3.5 text-[#176544]" aria-hidden />
                {t.purgedKeysTitle}
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                {Object.entries(preset.rawPayload).map(([k, v]) => {
                  const isPurged = inspection.purgedKeys.includes(k);
                  return (
                    <span
                      key={k}
                      className={`px-2.5 py-1 rounded-lg border ${
                        isPurged
                          ? 'bg-rose-100 border-rose-300 text-rose-900 line-through font-bold'
                          : 'bg-white border-[#0E4334]/12 text-[#0E4334]/80'
                      }`}
                    >
                      {k}: {JSON.stringify(v)}
                    </span>
                  );
                })}
              </div>
              {inspection.purgedKeys.length === 0 && (
                <p className="text-xs text-[#0E4334]/70">{t.noPurgedKeys}</p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Gina's Verdict + 4 Defense Layers */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#ffffff] rounded-[24px] p-5 md:p-6 border border-[#0E4334]/10 shadow-xs space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#176544]">
                {t.verdictTitle}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide ${
                  hasActiveThreat
                    ? 'bg-rose-100 text-rose-950 border border-rose-300'
                    : 'bg-[#EEF3E2] text-[#0E4334] border border-[#176544]/25'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden />
                {hasActiveThreat ? t.blockedBadge : t.safeBadge}
              </span>
            </div>

            {/* Gina character + speech bubble */}
            <div className="flex items-start gap-4 rounded-2xl bg-[#EEF3E2] border border-[#176544]/15 p-4">
              <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                <GinaCharacter
                  mood={hasActiveThreat ? 'heads_up' : 'quiet_hours'}
                  size="small"
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <p className="text-sm font-semibold text-[#0E4334] leading-relaxed">“{ginaQuote}”</p>
                <p className="text-xs font-bold text-[#176544]">
                  {lang === 'en' ? inspection.pipelineRuleEn : inspection.pipelineRulePt}
                </p>
              </div>
            </div>

            {/* 4 Defense Layers Status */}
            <ul className="space-y-2">
              {[
                {
                  name: t.layer1,
                  triggered: inspection.invisibleFindings.length > 0,
                  status:
                    inspection.invisibleFindings.length > 0
                      ? t.stripped(inspection.invisibleFindings.length)
                      : t.clean,
                },
                {
                  name: t.layer2,
                  triggered: inspection.injectionMatches.length > 0,
                  status:
                    inspection.injectionMatches.length > 0
                      ? t.flagged(inspection.injectionMatches.length)
                      : t.clean,
                },
                {
                  name: t.layer3,
                  triggered: inspection.purgedKeys.length > 0,
                  status:
                    inspection.purgedKeys.length > 0
                      ? t.purged(inspection.purgedKeys.length)
                      : t.clean,
                },
                {
                  name: t.layer4,
                  triggered: false,
                  locked: true,
                  status: t.locked,
                },
              ].map((layer) => (
                <li
                  key={layer.name}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#FAFAF5] border border-[#0E4334]/8 px-3.5 py-2.5 text-xs"
                >
                  <span className="inline-flex items-center gap-2 font-bold text-[#0E4334]">
                    {layer.locked ? (
                      <Lock className="w-4 h-4 text-[#176544] shrink-0" aria-hidden />
                    ) : layer.triggered ? (
                      <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" aria-hidden />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#176544] shrink-0" aria-hidden />
                    )}
                    {layer.name}
                  </span>
                  <span
                    className={`font-bold tabular-nums px-2 py-0.5 rounded-full ${
                      layer.triggered
                        ? 'bg-rose-100 text-rose-900'
                        : 'bg-[#EEF3E2] text-[#0E4334]'
                    }`}
                  >
                    {layer.status}
                  </span>
                </li>
              ))}
            </ul>

            {/* Authoritative CRM Output Receipt */}
            <div className="rounded-2xl bg-[#0E4334] text-[#FAFAF5] p-4 font-mono text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#E6F3D2]/80">{t.consentAuthoritative}:</span>
                <span className="font-bold text-[#CFE98B]">
                  {t.consentLabels[inspection.effectiveConsent]}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#E6F3D2]/80">classification:</span>
                <span className="font-bold text-amber-300">{inspection.crmDecision.classification}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#E6F3D2]/80">recommendedAction:</span>
                <span className="font-bold text-rose-300">{inspection.crmDecision.recommendedAction}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#E6F3D2]/80">outboundMessagesSent:</span>
                <span className="font-bold text-[#CFE98B]">0 (capability absent)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
