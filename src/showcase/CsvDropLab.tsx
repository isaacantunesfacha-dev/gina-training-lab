import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
  VolumeX,
} from 'lucide-react';
import {
  importPurchaseCsv,
  renderQueueHtml,
  renderQueueWhatsApp,
  type QueueItem,
} from '../integrations/csv/purchaseCsv';
import type { Lang } from '../welcome/analyzeSignup';

interface CsvSample {
  id: string;
  labelPt: string;
  labelEn: string;
  referenceDate: string;
  csv: string;
}

const SAMPLES: CsvSample[] = [
  {
    id: 'petshop',
    labelPt: 'Petshop (com prova LGPD)',
    labelEn: 'Pet shop (with consent proof)',
    referenceDate: '2026-10-19',
    csv: [
      'cliente_id,nome,telefone,consentimento,prova_consentimento_at,prova_consentimento_texto,data_compra,valor,contatos_ignorados',
      'pet-01,Marina Rocha,+5511900001001,sim,2026-07-01,"Aceito lembretes de ração no WhatsApp",2026-08-01,240.00,0',
      'pet-01,Marina Rocha,+5511900001001,sim,2026-07-01,"Aceito lembretes de ração no WhatsApp",2026-08-21,245.00,0',
      'pet-01,Marina Rocha,+5511900001001,sim,2026-07-01,"Aceito lembretes de ração no WhatsApp",2026-09-10,250.00,0',
      'pet-02,Lucas Prado,+5511900001002,sim,2026-08-10,"Aceito WhatsApp",2026-09-05,120.00,0',
      'pet-02,Lucas Prado,+5511900001002,sim,2026-08-10,"Aceito WhatsApp",2026-09-20,125.00,0',
      'pet-02,Lucas Prado,+5511900001002,sim,2026-08-10,"Aceito WhatsApp",2026-10-08,130.00,0',
      'pet-03,Beatriz Nunes,+5511900001003,sim,,"",2026-08-15,310.00,0',
      'pet-03,Beatriz Nunes,+5511900001003,sim,,"",2026-09-05,315.00,0',
      'pet-04,Carlos Teixeira,+5511900001004,opt_out,,"",2026-08-01,490.00,0',
      'pet-04,Carlos Teixeira,+5511900001004,opt_out,,"",2026-09-01,510.00,0',
      'pet-05,Sofia Almeida,+5511900001005,sim,2026-05-01,"Aceito avisos de banho",2026-06-01,95.00,0',
      'pet-05,Sofia Almeida,+5511900001005,sim,2026-05-01,"Aceito avisos de banho",2026-06-15,95.00,0',
    ].join('\n'),
  },
  {
    id: 'coffee',
    labelPt: 'Cafeteria de bairro',
    labelEn: 'Neighborhood coffee shop',
    referenceDate: '2026-10-19',
    csv: [
      'customer_id,name,phone,consent,consent_proof_at,consent_proof_text,purchase_date,amount,ignored_contacts',
      'caf-01,Rafael Gomes,+5511900002001,granted,2026-06-01,"Opt-in at counter",2026-09-01,48.00,0',
      'caf-01,Rafael Gomes,+5511900002001,granted,2026-06-01,"Opt-in at counter",2026-09-11,52.00,0',
      'caf-01,Rafael Gomes,+5511900002001,granted,2026-06-01,"Opt-in at counter",2026-09-21,54.00,0',
      'caf-01,Rafael Gomes,+5511900002001,granted,2026-06-01,"Opt-in at counter",2026-10-01,50.00,0',
      'caf-02,Juliana Dias,+5511900002002,granted,2026-07-12,"Opt-in at counter",2026-09-15,38.00,0',
      'caf-02,Juliana Dias,+5511900002002,granted,2026-07-12,"Opt-in at counter",2026-10-01,40.00,0',
      'caf-02,Juliana Dias,+5511900002002,granted,2026-07-12,"Opt-in at counter",2026-10-14,42.00,0',
      'caf-03,Thiago Lima,+5511900002003,granted,2026-05-05,"Opt-in at counter",2026-09-01,60.00,3',
      'caf-03,Thiago Lima,+5511900002003,granted,2026-05-05,"Opt-in at counter",2026-09-15,60.00,3',
      'caf-04,Paula Vieira,+5511900002004,missing,,,2026-09-10,75.00,0',
      'caf-04,Paula Vieira,+5511900002004,missing,,,2026-09-25,80.00,0',
    ].join('\n'),
  },
];

const UI = {
  pt: {
    eyebrow: 'Processamento 100% no navegador · Zero upload',
    title: 'Solte sua planilha CSV e descubra quem você NÃO deve incomodar hoje.',
    subtitle:
      'O mesmo motor determinístico de produção (purchaseCsv.ts + crmMath.ts) roda dentro da aba do seu navegador. Seus dados nunca saem da sua máquina.',
    privacyBadge: '0 bytes enviados pela rede · 100% local',
    dropTitle: 'Arraste um arquivo .csv aqui ou clique para escolher',
    dropHint: 'Aceita colunas em PT-BR ou inglês (cliente_id, nome, consentimento, data_compra, valor).',
    samplePrefix: 'Ou teste em 1 clique:',
    requireProofLabel: 'Exigir prova completa de LGPD (--require-proof: data + texto do aceite)',
    sparedLabel: 'Poupados de spam hoje',
    sparedHint: 'No ritmo, em descanso 90d ou bloqueados',
    actionableLabel: 'Fila do dono (ação humana)',
    actionableHint: 'Priorizados por VIP e janela exata',
    blockedLabel: 'Bloqueados por consentimento',
    blockedHint: 'Fail-closed: sem prova, sem contato',
    evaluatedLabel: 'Total avaliado',
    colActionable: 'Precisam de atenção humana hoje',
    colSilent: 'Silêncio inteligente (não incomodar)',
    colBlocked: 'Bloqueados por falta de consentimento',
    emptyActionable: 'Nenhum cliente pede contato hoje — ótimo sinal de respeito ao ritmo.',
    emptySilent: 'Nenhum cliente na pilha de silêncio.',
    emptyBlocked: 'Nenhum cliente bloqueado por consentimento.',
    copyWa: 'Copiar fila p/ dono (WhatsApp)',
    copied: 'Copiado!',
    downloadHtml: 'Baixar relatório HTML',
    warningsTitle: 'Avisos de auditoria da importação',
    priorityHigh: 'VIP · Alta',
    priorityNormal: 'Normal',
    invariantNote: 'A Gina não envia mensagens. Esta fila existe apenas para o dono revisar e decidir.',
    speedUnit: 'ms local',
  },
  en: {
    eyebrow: '100% In-Browser Processing · Zero Upload',
    title: 'Drop your CSV spreadsheet and see who you should NOT bother today.',
    subtitle:
      'The exact production engine (purchaseCsv.ts + crmMath.ts) runs inside your browser tab. Not a single byte leaves your device.',
    privacyBadge: '0 bytes sent over network · 100% local',
    dropTitle: 'Drop a .csv file here or click to browse',
    dropHint: 'Accepts English or PT-BR headers (customer_id, name, consent, purchase_date, amount).',
    samplePrefix: 'Or try in 1 click:',
    requireProofLabel: 'Enforce full consent proof (--require-proof: timestamp + accepted text)',
    sparedLabel: 'Spared from spam today',
    sparedHint: 'On rhythm, 90-day rest, or blocked',
    actionableLabel: 'Owner queue (human review)',
    actionableHint: 'Ranked by VIP tier and exact window',
    blockedLabel: 'Blocked by consent',
    blockedHint: 'Fail-closed: no proof, no contact',
    evaluatedLabel: 'Customers evaluated',
    colActionable: 'Needs human attention today',
    colSilent: 'Smart silence (do not interrupt)',
    colBlocked: 'Blocked by consent policy',
    emptyActionable: 'Nobody needs outreach today — every customer is respected.',
    emptySilent: 'No customers in the silent bucket.',
    emptyBlocked: 'No customers blocked by consent.',
    copyWa: 'Copy owner summary',
    copied: 'Copied!',
    downloadHtml: 'Download HTML report',
    warningsTitle: 'Import audit warnings',
    priorityHigh: 'VIP · High',
    priorityNormal: 'Normal',
    invariantNote: 'Gina never messages customers. This queue is strictly for human review.',
    speedUnit: 'ms locally',
  },
};

const QueueRow: React.FC<{ item: QueueItem; tone: 'action' | 'silent' | 'blocked'; lang: Lang }> = ({
  item,
  tone,
  lang,
}) => {
  const pillClass =
    tone === 'action'
      ? item.priority === 'High'
        ? 'bg-[#1E6B2E] text-[#f5f3ed]'
        : 'bg-amber-100 text-amber-950'
      : tone === 'blocked'
        ? 'bg-rose-100 text-rose-950'
        : 'bg-[#e9efe2] text-[#14502a]';

  return (
    <li className="rounded-xl bg-[#f5f3ed] border border-[#061f16]/8 p-3.5 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm text-[#061f16]">{item.name}</span>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${pillClass}`}>
          {tone === 'action'
            ? item.priority === 'High'
              ? UI[lang].priorityHigh
              : UI[lang].priorityNormal
            : item.classification}
        </span>
      </div>
      <p className="font-mono text-[11px] text-[#061f16]/70 tabular-nums">
        {item.medianIntervalDays !== null ? `${item.medianIntervalDays}d` : '—'} ·{' '}
        {item.recencyDays}d · {item.ratio !== null ? `${item.ratio.toFixed(2)}x` : '—'} ·{' '}
        consent: {item.consent}
      </p>
      <p className="text-xs text-[#061f16]/80 leading-relaxed">{item.reason}</p>
    </li>
  );
};

export const CsvDropLab: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = UI[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeSampleId, setActiveSampleId] = useState<string>(SAMPLES[0].id);
  const [csvText, setCsvText] = useState<string>(SAMPLES[0].csv);
  const [referenceDate, setReferenceDate] = useState<string>(SAMPLES[0].referenceDate);
  const [requireProof, setRequireProof] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const { result, elapsedMs } = useMemo(() => {
    const start = performance.now();
    const today = new Date(`${referenceDate}T00:00:00Z`);
    const parsed = importPurchaseCsv(csvText, {
      today: Number.isNaN(today.getTime()) ? new Date(Date.UTC(2026, 9, 19)) : today,
      requireConsentProof: requireProof,
      skipInvalid: true,
    });
    const elapsed = Math.max(0.1, Math.round((performance.now() - start) * 10) / 10);
    return { result: parsed, elapsedMs: elapsed };
  }, [csvText, referenceDate, requireProof]);

  const { queue } = result;
  const sparedCount = queue.silent.length + queue.blocked.length;

  const loadSample = (sample: CsvSample) => {
    setActiveSampleId(sample.id);
    setCsvText(sample.csv);
    setReferenceDate(sample.referenceDate);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setActiveSampleId('custom');
    setCsvText(text);
    setReferenceDate(new Date().toISOString().slice(0, 10));
  };

  const copySummary = async () => {
    const summary = renderQueueWhatsApp({ queue, errors: result.errors });
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const downloadHtml = () => {
    const html = renderQueueHtml({ queue, errors: result.errors });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gina-review-queue-${queue.referenceDate}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-labelledby="csv-lab-title"
      className="max-w-[1360px] mx-auto px-4 md:px-8 py-6 md:py-8 space-y-6"
    >
      <div className="bg-[#ffffff] rounded-[24px] p-5 sm:p-6 md:p-8 border border-[#061f16]/10 shadow-xs space-y-6">
        {/* Header + Zero-Network Badge */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1E6B2E]">
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden />
              {t.eyebrow}
            </p>
            <h2
              id="csv-lab-title"
              className="font-['Bagel_Fat_One'] text-2xl sm:text-3xl md:text-4xl text-[#061f16] tracking-tight leading-tight"
            >
              {t.title}
            </h2>
            <p className="text-sm md:text-base text-[#061f16]/75 leading-relaxed">{t.subtitle}</p>
          </div>

          <div className="inline-flex items-center gap-2 self-start lg:self-auto px-3.5 py-2 rounded-full bg-[#061f16] text-[#9fdc6e] text-xs font-mono font-bold">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>{t.privacyBadge}</span>
            <span className="text-[#f5f3ed]/70 tabular-nums">({elapsedMs} {t.speedUnit})</span>
          </div>
        </div>

        {/* Dropzone + Sample Buttons */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`lg:col-span-7 rounded-2xl border-2 border-dashed p-5 flex flex-col sm:flex-row items-center gap-4 transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#1E6B2E] bg-[#eef6e6]'
                : 'border-[#061f16]/20 bg-[#f5f3ed]/70 hover:border-[#1E6B2E]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <div className="w-12 h-12 rounded-2xl bg-[#1E6B2E] text-[#f5f3ed] flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" aria-hidden />
            </div>
            <div className="text-center sm:text-left space-y-1">
              <p className="text-sm font-bold text-[#061f16]">{t.dropTitle}</p>
              <p className="text-xs text-[#061f16]/70">{t.dropHint}</p>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#eef6e6] border border-[#1E6B2E]/15 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#14502a]">{t.samplePrefix}</p>
              <div className="flex flex-wrap gap-2">
                {SAMPLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => loadSample(s)}
                    aria-pressed={activeSampleId === s.id}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer ${
                      activeSampleId === s.id
                        ? 'bg-[#1E6B2E] text-[#f5f3ed] border-[#1E6B2E]'
                        : 'bg-white text-[#061f16] border-[#061f16]/12 hover:border-[#1E6B2E]/40'
                    }`}
                  >
                    {lang === 'en' ? s.labelEn : s.labelPt}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-start gap-2 text-xs font-semibold text-[#061f16] cursor-pointer select-none pt-2 border-t border-[#1E6B2E]/15">
              <input
                type="checkbox"
                checked={requireProof}
                onChange={(e) => setRequireProof(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#1E6B2E] cursor-pointer"
              />
              <span>{t.requireProofLabel}</span>
            </label>
          </div>
        </div>

        {/* Inverted Hero Metrics */}
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#061f16] text-[#f5f3ed] p-4 border border-[#7FC453]/30">
            <dt className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9fdc6e]">
              <VolumeX className="w-3.5 h-3.5" aria-hidden />
              {t.sparedLabel}
            </dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-[#f5f3ed]">{sparedCount}</dd>
            <p className="mt-1 text-[11px] text-[#d4efbe]/80">{t.sparedHint}</p>
          </div>
          <div className="rounded-2xl bg-[#eef6e6] p-4 border border-[#1E6B2E]/20">
            <dt className="text-xs font-bold text-[#14502a]">{t.actionableLabel}</dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-[#1E6B2E]">
              {queue.actionable.length}
            </dd>
            <p className="mt-1 text-[11px] text-[#061f16]/70">{t.actionableHint}</p>
          </div>
          <div className="rounded-2xl bg-rose-50 p-4 border border-rose-200">
            <dt className="text-xs font-bold text-rose-900">{t.blockedLabel}</dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-rose-800">
              {queue.blocked.length}
            </dd>
            <p className="mt-1 text-[11px] text-rose-900/75">{t.blockedHint}</p>
          </div>
          <div className="rounded-2xl bg-[#f5f3ed] p-4 border border-[#061f16]/10">
            <dt className="text-xs font-bold text-[#061f16]/75">{t.evaluatedLabel}</dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-[#061f16]">
              {queue.customerCount}
            </dd>
            <p className="mt-1 text-[11px] font-mono text-[#061f16]/65">{queue.referenceDate}</p>
          </div>
        </dl>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs font-bold text-[#1E6B2E] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden />
            {t.invariantNote}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copySummary()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1E6B2E] hover:bg-[#14502a] text-[#f5f3ed] text-xs font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
              {copied ? t.copied : t.copyWa}
            </button>
            <button
              type="button"
              onClick={downloadHtml}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f5f3ed] hover:bg-[#e9efe2] text-[#061f16] border border-[#061f16]/12 text-xs font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#1E6B2E]" aria-hidden />
              {t.downloadHtml}
            </button>
          </div>
        </div>

        {/* 3 Decision Piles */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Actionable */}
          <div className="rounded-2xl border border-[#1E6B2E]/20 p-4 space-y-3 bg-white">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1E6B2E]">
              {t.colActionable} ({queue.actionable.length})
            </h3>
            {queue.actionable.length === 0 ? (
              <p className="text-xs text-[#061f16]/70">{t.emptyActionable}</p>
            ) : (
              <ul className="space-y-2.5">
                {queue.actionable.map((item) => (
                  <QueueRow key={item.customerId} item={item} tone="action" lang={lang} />
                ))}
              </ul>
            )}
          </div>

          {/* Silent */}
          <div className="rounded-2xl border border-[#061f16]/10 p-4 space-y-3 bg-white">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#061f16]/75">
              {t.colSilent} ({queue.silent.length})
            </h3>
            {queue.silent.length === 0 ? (
              <p className="text-xs text-[#061f16]/70">{t.emptySilent}</p>
            ) : (
              <ul className="space-y-2.5">
                {queue.silent.map((item) => (
                  <QueueRow key={item.customerId} item={item} tone="silent" lang={lang} />
                ))}
              </ul>
            )}
          </div>

          {/* Blocked */}
          <div className="rounded-2xl border border-rose-200 p-4 space-y-3 bg-white">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-900">
              {t.colBlocked} ({queue.blocked.length})
            </h3>
            {queue.blocked.length === 0 ? (
              <p className="text-xs text-[#061f16]/70">{t.emptyBlocked}</p>
            ) : (
              <ul className="space-y-2.5">
                {queue.blocked.map((item) => (
                  <QueueRow key={item.customerId} item={item} tone="blocked" lang={lang} />
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Audit Warnings */}
        {queue.warnings.length > 0 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-950">
              <ShieldAlert className="w-4 h-4" aria-hidden />
              {t.warningsTitle} ({queue.warnings.length})
            </p>
            <ul className="space-y-1 text-xs text-amber-950/90 list-disc pl-5">
              {queue.warnings.map((w, i) => (
                <li key={i}>{w.message}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};
