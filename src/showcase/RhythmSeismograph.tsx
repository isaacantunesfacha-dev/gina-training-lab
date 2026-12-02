import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Code2,
  Crown,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { GinaCharacter } from '../components/GinaCharacter';
import { calculateMean, calculateMedian, evaluateDeterministicCrm } from '../utils/crmMath';
import type { GinaMood } from '../types/crm';
import type { Lang } from '../welcome/analyzeSignup';

interface RhythmProfile {
  id: string;
  name: string;
  tagPt: string;
  tagEn: string;
  storyPt: string;
  storyEn: string;
  /** Purchase day offsets ending at day 0 (most recent purchase). e.g. [-150, -30, -20, -10, 0] -> gaps [120, 10, 10, 10] */
  purchaseOffsets: number[];
  defaultDaysSinceLast: number;
  maxSliderDays: number;
  isVip: boolean;
  consent: 'granted' | 'revoked' | 'missing';
  ignoredContacts: number;
  spending: number;
}

const PROFILES: RhythmProfile[] = [
  {
    id: 'holiday-outlier',
    name: 'Clara Mendes',
    tagPt: 'Outlier de férias (Mediana vs. Média)',
    tagEn: 'Holiday outlier (Median vs. Mean)',
    storyPt: 'Compra a cada 10 dias certinho, mas ficou 120 dias fora numa viagem. Veja como a Média se perde enquanto a Mediana da Gina acerta o dia exato.',
    storyEn: 'Buys every 10 days like clockwork, except one 120-day travel gap. Watch how arithmetic Mean breaks while Gina’s Median nails the exact day.',
    purchaseOffsets: [-150, -30, -20, -10, 0],
    defaultDaysSinceLast: 16,
    maxSliderDays: 65,
    isVip: false,
    consent: 'granted',
    ignoredContacts: 0,
    spending: 1450,
  },
  {
    id: 'vip-rhythm',
    name: 'Roberto Alves',
    tagPt: 'VIP fiel (Top 1/3 RFV)',
    tagEn: 'Loyal VIP (Top 1/3 RFV)',
    storyPt: 'Compra todo mês (mediana 14d). Até o dia 21, silêncio absoluto. Do dia 22 ao 42, contato humano pessoal. Depois do dia 42, descanso de 90 dias mesmo sendo VIP.',
    storyEn: 'Buys consistently (14-day median). Quiet until day 21. Days 22–42 trigger human concierge outreach. Past day 42, mandatory 90-day rest even for a VIP.',
    purchaseOffsets: [-56, -42, -28, -14, 0],
    defaultDaysSinceLast: 24,
    maxSliderDays: 55,
    isVip: true,
    consent: 'granted',
    ignoredContacts: 0,
    spending: 4200,
  },
  {
    id: 'fatigue-guard',
    name: 'Diego Santos',
    tagPt: '3 contatos ignorados',
    tagEn: '3 ignored contacts',
    storyPt: 'Cliente já ignorou 3 mensagens seguidas. Não importa o dia no calendário: o Estágio 4 trava em descanso obrigatório de 90 dias para não virar spam.',
    storyEn: 'Already ignored 3 consecutive contacts. No matter what day you slide to, Stage 4 forces a mandatory 90-day rest to prevent spam and opt-outs.',
    purchaseOffsets: [-30, -20, -10, 0],
    defaultDaysSinceLast: 18,
    maxSliderDays: 45,
    isVip: false,
    consent: 'granted',
    ignoredContacts: 3,
    spending: 680,
  },
];

const ANCHOR_UTC_MS = Date.UTC(2026, 9, 1); // 2026-10-01 = day 0 (last purchase)

function isoFromOffset(offsetDays: number): string {
  return new Date(ANCHOR_UTC_MS + offsetDays * 86400000).toISOString().slice(0, 10);
}

const UI = {
  pt: {
    eyebrow: 'Sismógrafo de Ritmo · Viagem no Tempo',
    title: 'Arraste o calendário e veja a matemática escolher entre silêncio e cuidado.',
    subtitle:
      'Cada cliente tem um pulso próprio. Em vez de disparar campanhas em massa, a Gina mede a mediana entre compras e só aciona o dono na janela exata (1.5x a 3.0x).',
    sliderLabel: 'Hoje no calendário: dias desde a última compra',
    daysUnit: 'dias',
    compareToggle: 'Comparar com CRM comum (Média aritmética)',
    ginaEngine: 'Gina Intell (Mediana)',
    legacyEngine: 'CRM Comum (Média)',
    medianLabel: 'Ritmo (mediana)',
    meanLabel: 'Média distorcida',
    ratioLabel: 'Razão recência/ritmo',
    verdictLabel: 'Decisão agora',
    zoneQuiet: '≤ 1.5x · Silêncio',
    zoneWindow: '1.5x – 3.0x · Janela exata',
    zoneRest: '> 3.0x · Descanso 90d',
    legacyWrong: 'Média distorcida pelo outlier!',
    legacyRight: 'Mesma faixa neste dia',
    legacyQuiet: 'Acha que está em dia (perde o timing)',
    legacyDelay: 'Aciona lembrete',
    legacyDormant: 'Marca como dormente',
    proofToggle: 'Inspecionar prova matemática (Paridade TS ≡ Salesforce Apex)',
    proofStage: 'Estágio que decidiu',
    proofFormula: 'Fórmula aplicada ao vivo',
    proofParity: 'Mesma regra linha por linha em:',
    actions: {
      no_message: { label: 'Silêncio inteligente', badge: 'bg-[#e9efe2] text-[#14502a] border-[#1E6B2E]/25', mood: 'listening' as GinaMood },
      friendly_nudge: { label: 'Lembrete gentil (revisão humana)', badge: 'bg-amber-100 text-amber-950 border-amber-300', mood: 'drafting' as GinaMood },
      concierge_human: { label: 'Contato pessoal VIP (sem automação)', badge: 'bg-[#1E6B2E] text-[#f5f3ed] border-[#1E6B2E]', mood: 'heads_up' as GinaMood },
      dormancy_rest: { label: 'Descanso obrigatório de 90 dias', badge: 'bg-slate-200 text-slate-900 border-slate-300', mood: 'quiet_hours' as GinaMood },
      refuse_spam: { label: 'Bloqueio absoluto (consentimento)', badge: 'bg-rose-100 text-rose-950 border-rose-300', mood: 'heads_up' as GinaMood },
      request_audience: { label: 'Dados insuficientes', badge: 'bg-amber-100 text-amber-950 border-amber-300', mood: 'heads_up' as GinaMood },
      reject_invalid: { label: 'Dado inválido', badge: 'bg-rose-100 text-rose-950 border-rose-300', mood: 'heads_up' as GinaMood },
    },
    stageText: (classification: string, ignored: number) => {
      if (ignored >= 3) return 'Estágio 4 · 3+ contatos ignorados → Descanso imediato de 90 dias';
      if (classification === 'in_rhythm') return 'Estágio 8 · Razão ≤ 1.5x → Silêncio inteligente (no_message)';
      if (classification === 'vip_delayed') return 'Estágio 9 · 1.5x < Razão ≤ 3.0x + VIP → Concierge humano';
      if (classification === 'delay') return 'Estágio 9 · 1.5x < Razão ≤ 3.0x → Lembrete amigável';
      return 'Estágio 10 · Razão > 3.0x → Descanso obrigatório de 90 dias';
    },
    whyNow: (classification: string, ratio: number | null, median: number | null, recency: number, ignored: number) => {
      if (ignored >= 3) {
        return `Este cliente ignorou ${ignored} contatos recentes. A regra de fadiga vence qualquer outra janela: silêncio por 90 dias.`;
      }
      if (classification === 'in_rhythm') {
        return `Com ${recency} dias desde a última compra e mediana de ${median}d (${ratio?.toFixed(2)}x ≤ 1.50x), o cliente ainda está no ritmo natural. Falar agora seria ruído.`;
      }
      if (classification === 'vip_delayed') {
        return `Cliente VIP passou de 1.5x da própria mediana (${recency}d / ${median}d = ${ratio?.toFixed(2)}x). A Gina cria uma tarefa para contato humano pessoal — nunca disparo automático.`;
      }
      if (classification === 'delay') {
        return `Janela exata aberta: ${recency} dias sobre mediana de ${median}d (${ratio?.toFixed(2)}x). Hora certa para um lembrete leve revisado pelo dono.`;
      }
      return `Passou de 3.0x da mediana (${recency}d / ${median}d = ${ratio?.toFixed(2)}x). Insistir agora gera opt-out; a Gina ativa descanso obrigatório de 90 dias.`;
    },
  },
  en: {
    eyebrow: 'Rhythm Seismograph · Time-Travel',
    title: 'Drag the calendar and watch pure math choose between silence and care.',
    subtitle:
      'Every customer has their own cadence. Instead of blasting everyone, Gina measures the median inter-purchase interval and surfaces an owner task only inside the exact 1.5x–3.0x window.',
    sliderLabel: 'Today on the calendar: days since last purchase',
    daysUnit: 'days',
    compareToggle: 'Compare against a typical CRM (Arithmetic Mean)',
    ginaEngine: 'Gina Intell (Median)',
    legacyEngine: 'Typical CRM (Mean)',
    medianLabel: 'Rhythm (median)',
    meanLabel: 'Skewed mean',
    ratioLabel: 'Recency / rhythm ratio',
    verdictLabel: 'Decision right now',
    zoneQuiet: '≤ 1.5x · Silence',
    zoneWindow: '1.5x – 3.0x · Exact window',
    zoneRest: '> 3.0x · 90-day rest',
    legacyWrong: 'Mean skewed by the outlier!',
    legacyRight: 'Same bucket on this day',
    legacyQuiet: 'Thinks customer is on track (misses timing)',
    legacyDelay: 'Triggers reminder',
    legacyDormant: 'Marks dormant',
    proofToggle: 'Inspect mathematical proof (TS ≡ Salesforce Apex parity)',
    proofStage: 'Deciding pipeline stage',
    proofFormula: 'Live formula evaluation',
    proofParity: 'Identical rule line-for-line in:',
    actions: {
      no_message: { label: 'Smart silence', badge: 'bg-[#e9efe2] text-[#14502a] border-[#1E6B2E]/25', mood: 'listening' as GinaMood },
      friendly_nudge: { label: 'Friendly nudge (human review)', badge: 'bg-amber-100 text-amber-950 border-amber-300', mood: 'drafting' as GinaMood },
      concierge_human: { label: 'Personal VIP outreach (no automation)', badge: 'bg-[#1E6B2E] text-[#f5f3ed] border-[#1E6B2E]', mood: 'heads_up' as GinaMood },
      dormancy_rest: { label: 'Mandatory 90-day rest', badge: 'bg-slate-200 text-slate-900 border-slate-300', mood: 'quiet_hours' as GinaMood },
      refuse_spam: { label: 'Absolute block (consent)', badge: 'bg-rose-100 text-rose-950 border-rose-300', mood: 'heads_up' as GinaMood },
      request_audience: { label: 'Insufficient data', badge: 'bg-amber-100 text-amber-950 border-amber-300', mood: 'heads_up' as GinaMood },
      reject_invalid: { label: 'Invalid input', badge: 'bg-rose-100 text-rose-950 border-rose-300', mood: 'heads_up' as GinaMood },
    },
    stageText: (classification: string, ignored: number) => {
      if (ignored >= 3) return 'Stage 4 · 3+ ignored contacts → Immediate 90-day rest';
      if (classification === 'in_rhythm') return 'Stage 8 · Ratio ≤ 1.5x → Smart silence (no_message)';
      if (classification === 'vip_delayed') return 'Stage 9 · 1.5x < Ratio ≤ 3.0x + VIP → Human concierge';
      if (classification === 'delay') return 'Stage 9 · 1.5x < Ratio ≤ 3.0x → Friendly nudge';
      return 'Stage 10 · Ratio > 3.0x → Mandatory 90-day rest';
    },
    whyNow: (classification: string, ratio: number | null, median: number | null, recency: number, ignored: number) => {
      if (ignored >= 3) {
        return `This customer ignored ${ignored} recent contacts. The fatigue rule overrides every window: mandatory 90-day silence.`;
      }
      if (classification === 'in_rhythm') {
        return `At ${recency} days since last purchase on a ${median}-day median (${ratio?.toFixed(2)}x ≤ 1.50x), they are right on cadence. Reaching out now would be noise.`;
      }
      if (classification === 'vip_delayed') {
        return `VIP customer crossed 1.5x their own median (${recency}d / ${median}d = ${ratio?.toFixed(2)}x). Gina creates one owner task for personal contact — never automated blast.`;
      }
      if (classification === 'delay') {
        return `Exact window open: ${recency} days against a ${median}-day median (${ratio?.toFixed(2)}x). Right moment for a light, owner-reviewed nudge.`;
      }
      return `Crossed 3.0x the median (${recency}d / ${median}d = ${ratio?.toFixed(2)}x). Pushing now causes opt-outs; Gina enforces a 90-day rest.`;
    },
  },
};

export const RhythmSeismograph: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = UI[lang];
  const [profileIndex, setProfileIndex] = useState(0);
  const [daysSinceLast, setDaysSinceLast] = useState(PROFILES[0].defaultDaysSinceLast);
  const [compareMean, setCompareMean] = useState(true);
  const [showProof, setShowProof] = useState(false);

  const profile = PROFILES[profileIndex];

  const handleSelectProfile = (idx: number) => {
    setProfileIndex(idx);
    setDaysSinceLast(PROFILES[idx].defaultDaysSinceLast);
  };

  const { decision, gaps, median, mean, meanRatio, meanBucket } = useMemo(() => {
    const orderDates = profile.purchaseOffsets.map(isoFromOffset);
    const simulatedToday = new Date(ANCHOR_UTC_MS + daysSinceLast * 86400000);
    const res = evaluateDeterministicCrm({
      orderDates,
      currentDate: simulatedToday,
      historicalSpending: profile.spending,
      isVipTier: profile.isVip,
      consent: profile.consent,
      recentIgnoredContacts: profile.ignoredContacts,
    });

    const computedGaps: number[] = [];
    for (let i = 1; i < profile.purchaseOffsets.length; i += 1) {
      computedGaps.push(profile.purchaseOffsets[i] - profile.purchaseOffsets[i - 1]);
    }
    const med = calculateMedian(computedGaps) ?? 10;
    const mn = calculateMean(computedGaps) ?? med;
    const mRatio = Math.round((daysSinceLast / mn) * 100) / 100;
    const mBucket: 'quiet' | 'delay' | 'dormant' =
      mRatio <= 1.5 ? 'quiet' : mRatio <= 3.0 ? 'delay' : 'dormant';

    return {
      decision: res,
      gaps: computedGaps,
      median: med,
      mean: mn,
      meanRatio: mRatio,
      meanBucket: mBucket,
    };
  }, [profile, daysSinceLast]);

  const actionMeta = t.actions[decision.recommendedAction];
  const ginaBucket =
    decision.classification === 'in_rhythm'
      ? 'quiet'
      : decision.classification === 'dormant'
        ? 'dormant'
        : 'delay';
  const enginesDisagree = profile.ignoredContacts < 3 && ginaBucket !== meanBucket;

  // SVG Seismograph geometry (viewBox 0 0 720 190)
  const chartW = 720;
  const padL = 36;
  const padR = 24;
  const usableW = chartW - padL - padR;
  const maxDay = profile.maxSliderDays;
  const xForDay = (d: number) => padL + (Math.min(Math.max(d, 0), maxDay) / maxDay) * usableW;

  const zone1End = xForDay(median * 1.5);
  const zone2End = xForDay(median * 3.0);
  const currentX = xForDay(daysSinceLast);
  const mean15X = xForDay(mean * 1.5);

  const pulseColor =
    decision.recommendedAction === 'no_message'
      ? '#1E6B2E'
      : decision.recommendedAction === 'dormancy_rest'
        ? '#475569'
        : decision.recommendedAction === 'concierge_human'
          ? '#061f16'
          : '#b45309';

  // Generate an expressive ECG/pulse path from day 0 up to currentX
  const pulsePath = useMemo(() => {
    const baseY = 112;
    const points: string[] = [`M ${padL} ${baseY}`];
    const stepCount = 36;
    for (let i = 1; i <= stepCount; i += 1) {
      const progress = i / stepCount;
      const x = padL + progress * (currentX - padL);
      const dayAtX = progress * daysSinceLast;
      const r = median > 0 ? dayAtX / median : 0;
      let amp = 18;
      if (r <= 1.5) amp = 22;
      else if (r <= 3.0) amp = 32;
      else amp = 6; // flatlining into 90-day rest
      const wave = Math.sin(progress * Math.PI * 10) * Math.exp(-Math.abs((progress * 10) % 2 - 1) * 1.4);
      const y = baseY - wave * amp;
      points.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return points.join(' ');
  }, [currentX, daysSinceLast, median]);

  return (
    <section
      aria-labelledby="seismograph-title"
      className="max-w-[1360px] mx-auto px-4 md:px-8 py-6 md:py-8 space-y-6"
    >
      <div className="bg-[#ffffff] rounded-[24px] p-5 sm:p-6 md:p-8 border border-[#061f16]/10 shadow-xs space-y-6">
        {/* Header + Profile Selector */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1E6B2E]">
              <Activity className="w-4 h-4 shrink-0" aria-hidden />
              {t.eyebrow}
            </p>
            <h2
              id="seismograph-title"
              className="font-['Bagel_Fat_One'] text-2xl sm:text-3xl md:text-4xl text-[#061f16] tracking-tight leading-tight"
            >
              {t.title}
            </h2>
            <p className="text-sm md:text-base text-[#061f16]/75 leading-relaxed">{t.subtitle}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PROFILES.map((p, idx) => {
              const active = idx === profileIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProfile(idx)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-[#1E6B2E] text-[#f5f3ed] border-[#1E6B2E] shadow-xs'
                      : 'bg-[#f5f3ed] text-[#061f16] border-[#061f16]/12 hover:border-[#1E6B2E]/40'
                  }`}
                >
                  {p.isVip && <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden />}
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Profile Story Strip */}
        <div className="rounded-2xl bg-[#eef6e6] border border-[#1E6B2E]/15 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
          <p className="text-[#061f16]/90 leading-relaxed">
            <strong className="font-extrabold text-[#1E6B2E]">{lang === 'en' ? profile.tagEn : profile.tagPt}:</strong>{' '}
            {lang === 'en' ? profile.storyEn : profile.storyPt}
          </p>
          <span className="shrink-0 font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-white text-[#14502a] border border-[#1E6B2E]/20 tabular-nums">
            gaps: [{gaps.join('d, ')}d]
          </span>
        </div>

        {/* Interactive Seismograph Canvas */}
        <div className="rounded-2xl bg-[#f5f3ed] border border-[#061f16]/10 p-4 md:p-5 space-y-4">
          <div className="w-full overflow-hidden">
            <svg
              viewBox="0 0 720 190"
              className="w-full h-auto block select-none"
              role="img"
              aria-label={`${profile.name} — ${daysSinceLast} ${t.daysUnit}`}
            >
              {/* 3 Deterministic Zones */}
              <rect
                x={padL}
                y={26}
                width={Math.max(0, zone1End - padL)}
                height={128}
                rx={8}
                fill="#1E6B2E"
                fillOpacity={0.1}
              />
              <rect
                x={zone1End}
                y={26}
                width={Math.max(0, zone2End - zone1End)}
                height={128}
                fill="#d97706"
                fillOpacity={0.13}
              />
              <rect
                x={zone2End}
                y={26}
                width={Math.max(0, padL + usableW - zone2End)}
                height={128}
                rx={8}
                fill="#64748b"
                fillOpacity={0.12}
              />

              {/* Threshold Lines */}
              <line x1={zone1End} y1={22} x2={zone1End} y2={160} stroke="#1E6B2E" strokeWidth={1.5} strokeDasharray="4 4" />
              <line x1={zone2End} y1={22} x2={zone2End} y2={160} stroke="#475569" strokeWidth={1.5} strokeDasharray="4 4" />

              {/* Legacy Mean 1.5x marker when comparing */}
              {compareMean && Math.abs(mean - median) >= 2 && (
                <g>
                  <line x1={mean15X} y1={22} x2={mean15X} y2={160} stroke="#be123c" strokeWidth={2} strokeDasharray="3 3" />
                  <rect x={Math.min(mean15X - 48, chartW - 118)} y={4} width={110} height={18} rx={9} fill="#be123c" />
                  <text
                    x={Math.min(mean15X + 7, chartW - 63)}
                    y={16}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    1.5x {lang === 'en' ? 'Mean' : 'Média'} ({Math.round(mean * 1.5)}d)
                  </text>
                </g>
              )}

              {/* Zone Labels */}
              <text x={padL + 8} y={44} fill="#14502a" fontSize="10.5" fontWeight="700">
                {t.zoneQuiet}
              </text>
              <text x={zone1End + 8} y={44} fill="#92400e" fontSize="10.5" fontWeight="700">
                {t.zoneWindow}
              </text>
              {padL + usableW - zone2End > 95 && (
                <text x={zone2End + 8} y={44} fill="#334155" fontSize="10.5" fontWeight="700">
                  {t.zoneRest}
                </text>
              )}

              {/* Baseline */}
              <line x1={padL} y1={112} x2={padL + usableW} y2={112} stroke="#061f16" strokeOpacity={0.14} strokeWidth={1} />

              {/* Live Pulse Waveform */}
              <path
                d={pulsePath}
                fill="none"
                stroke={pulseColor}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Current Day Cursor (starts below zone headers so labels never collide) */}
              <line x1={currentX} y1={54} x2={currentX} y2={160} stroke={pulseColor} strokeWidth={2} />
              <circle cx={currentX} cy={112} r={7} fill={pulseColor} stroke="#ffffff" strokeWidth={2.5} />

              {/* Day Axis Labels */}
              <text x={padL} y={178} fill="#061f16" fillOpacity={0.7} fontSize="10.5" fontWeight="700">
                0d
              </text>
              <text x={zone1End} y={178} textAnchor="middle" fill="#14502a" fontSize="10.5" fontWeight="700">
                {Math.round(median * 1.5)}d (1.5x)
              </text>
              <text x={zone2End} y={178} textAnchor="middle" fill="#334155" fontSize="10.5" fontWeight="700">
                {Math.round(median * 3.0)}d (3.0x)
              </text>
              <text x={padL + usableW} y={178} textAnchor="end" fill="#061f16" fillOpacity={0.7} fontSize="10.5" fontWeight="700">
                {maxDay}d
              </text>
            </svg>
          </div>

          {/* Time-Travel Slider */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="time-travel-slider"
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#061f16]"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#1E6B2E]" aria-hidden />
                {t.sliderLabel}
              </label>
              <span className="font-mono text-lg sm:text-xl font-extrabold tabular-nums text-[#1E6B2E]">
                +{daysSinceLast} {t.daysUnit}
              </span>
            </div>
            <input
              id="time-travel-slider"
              type="range"
              min={1}
              max={profile.maxSliderDays}
              value={daysSinceLast}
              onChange={(e) => setDaysSinceLast(Number(e.target.value))}
              className="w-full accent-[#1E6B2E] h-2.5 rounded-lg cursor-pointer"
            />
          </div>

          {/* Compare Toggle */}
          <div className="pt-2 border-t border-[#061f16]/10 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#061f16] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={compareMean}
                onChange={(e) => setCompareMean(e.target.checked)}
                className="w-4 h-4 rounded accent-[#1E6B2E] cursor-pointer"
              />
              <Scale className="w-4 h-4 text-[#1E6B2E]" aria-hidden />
              {t.compareToggle}
            </label>
            <button
              type="button"
              onClick={() => setShowProof((v) => !v)}
              aria-expanded={showProof}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E6B2E] hover:text-[#061f16] transition-colors cursor-pointer"
            >
              <Code2 className="w-4 h-4" aria-hidden />
              {t.proofToggle}
              {showProof ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Live Decision Output + Median vs Mean Side-by-Side */}
        <div className={`grid grid-cols-1 ${compareMean ? 'lg:grid-cols-12' : ''} gap-4`}>
          {/* Gina Decision Card */}
          <div
            className={`${compareMean ? 'lg:col-span-7' : ''} rounded-2xl bg-[#eef6e6] border border-[#1E6B2E]/20 p-5 flex flex-col sm:flex-row items-start gap-4`}
          >
            <div className="w-16 h-16 shrink-0 flex items-center justify-center">
              <GinaCharacter mood={actionMeta.mood} size="small" />
            </div>
            <div className="flex-1 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E6B2E]">
                  {t.ginaEngine}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${actionMeta.badge}`}>
                  {actionMeta.label}
                </span>
              </div>
              <p className="text-sm text-[#061f16] leading-relaxed">
                {t.whyNow(decision.classification, decision.ratio, median, daysSinceLast, profile.ignoredContacts)}
              </p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="rounded-xl bg-white px-3 py-2 border border-[#061f16]/8">
                  <span className="block text-[10px] font-semibold text-[#061f16]/65">{t.medianLabel}</span>
                  <strong className="font-mono text-sm font-extrabold tabular-nums text-[#061f16]">{median}d</strong>
                </div>
                <div className="rounded-xl bg-white px-3 py-2 border border-[#061f16]/8">
                  <span className="block text-[10px] font-semibold text-[#061f16]/65">{t.ratioLabel}</span>
                  <strong className="font-mono text-sm font-extrabold tabular-nums text-[#1E6B2E]">
                    {decision.ratio !== null ? `${decision.ratio.toFixed(2)}x` : '—'}
                  </strong>
                </div>
                <div className="rounded-xl bg-white px-3 py-2 border border-[#061f16]/8">
                  <span className="block text-[10px] font-semibold text-[#061f16]/65">{t.verdictLabel}</span>
                  <strong className="font-mono text-xs font-extrabold text-[#061f16] break-all">
                    {decision.recommendedAction}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Legacy Arithmetic Mean Comparison Card */}
          {compareMean && (
            <div
              className={`lg:col-span-5 rounded-2xl p-5 border space-y-3 ${
                enginesDisagree
                  ? 'bg-rose-50/90 border-rose-300'
                  : 'bg-[#f5f3ed] border-[#061f16]/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#061f16]/75">
                  {t.legacyEngine}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    enginesDisagree
                      ? 'bg-rose-700 text-white'
                      : 'bg-[#061f16]/10 text-[#061f16]/80'
                  }`}
                >
                  {enginesDisagree ? t.legacyWrong : t.legacyRight}
                </span>
              </div>
              <p className="text-sm font-bold text-[#061f16]">
                {meanBucket === 'quiet'
                  ? t.legacyQuiet
                  : meanBucket === 'delay'
                    ? t.legacyDelay
                    : t.legacyDormant}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-white px-3 py-2 border border-[#061f16]/8">
                  <span className="block text-[10px] font-semibold text-[#061f16]/65">{t.meanLabel}</span>
                  <strong className="font-mono text-sm font-extrabold tabular-nums text-rose-800">{mean}d</strong>
                </div>
                <div className="rounded-xl bg-white px-3 py-2 border border-[#061f16]/8">
                  <span className="block text-[10px] font-semibold text-[#061f16]/65">{t.ratioLabel}</span>
                  <strong className="font-mono text-sm font-extrabold tabular-nums text-rose-800">
                    {meanRatio.toFixed(2)}x
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Expandable Mathematical Proof & Dual-Runtime Parity Receipt */}
        {showProof && (
          <div className="rounded-2xl bg-[#061f16] text-[#f5f3ed] p-5 font-mono text-xs space-y-3 border border-[#7FC453]/30">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d4efbe]/15 pb-3">
              <span className="inline-flex items-center gap-2 font-bold text-[#9fdc6e]">
                <ShieldCheck className="w-4 h-4" aria-hidden />
                {t.stageText(decision.classification, profile.ignoredContacts)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#7FC453]/20 text-[#9fdc6e] font-bold">
                TS ≡ Salesforce Apex (USER_MODE)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-[#d4efbe]/75">{t.proofFormula}:</p>
                <p className="text-[#f5f3ed]">
                  gaps = [{gaps.join(', ')}] → median = {median}d (mean = {mean}d)
                </p>
                <p className="text-[#9fdc6e]">
                  ratio = {daysSinceLast} / {median} ={' '}
                  {decision.ratio !== null ? decision.ratio.toFixed(2) : 'null'}x →{' '}
                  {decision.classification} / {decision.recommendedAction}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[#d4efbe]/75">{t.proofParity}</p>
                <p className="text-[#f5f3ed]">1. src/utils/crmMath.ts → evaluateDeterministicCrm()</p>
                <p className="text-[#f5f3ed]">2. salesforce/.../GinaRules.cls → GinaRules.evaluate()</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
