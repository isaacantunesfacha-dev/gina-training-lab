import { labels } from '../integrations/queue/messages';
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
import { toEnglish } from '../integrations/queue/english';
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
      'customer_id,name,phone,consent,consent_proof_at,consent_proof_text,purchase_date,amount,ignored_contacts',
      'pet-01,Marina Rocha,+5511900001001,granted,2026-07-01,"WhatsApp pet food reminders",2026-08-01,240.00,0',
      'pet-01,Marina Rocha,+5511900001001,granted,2026-07-01,"WhatsApp pet food reminders",2026-08-21,245.00,0',
      'pet-01,Marina Rocha,+5511900001001,granted,2026-07-01,"WhatsApp pet food reminders",2026-09-10,250.00,0',
      'pet-02,Lucas Prado,+5511900001002,granted,2026-08-10,"WhatsApp reminders",2026-09-05,120.00,0',
      'pet-02,Lucas Prado,+5511900001002,granted,2026-08-10,"WhatsApp reminders",2026-09-20,125.00,0',
      'pet-02,Lucas Prado,+5511900001002,granted,2026-08-10,"WhatsApp reminders",2026-10-08,130.00,0',
      'pet-03,Beatriz Nunes,+5511900001003,granted,,"",2026-08-15,310.00,0',
      'pet-03,Beatriz Nunes,+5511900001003,granted,,"",2026-09-05,315.00,0',
      'pet-04,Carlos Teixeira,+5511900001004,opt_out,,"",2026-08-01,490.00,0',
      'pet-04,Carlos Teixeira,+5511900001004,opt_out,,"",2026-09-01,510.00,0',
      'pet-05,Sofia Almeida,+5511900001005,granted,2026-05-01,"Grooming reminders",2026-06-01,95.00,0',
      'pet-05,Sofia Almeida,+5511900001005,granted,2026-05-01,"Grooming reminders",2026-06-15,95.00,0',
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
    eyebrow: 'Roda no seu navegador',
    title: 'Solte sua planilha e veja quem deixar em paz hoje.',
    subtitle:
      'As mesmas regras que a Gina usa no CRM rodam nesta aba. Seu arquivo fica no seu computador.',
    privacyBadge: 'Arquivo não enviado',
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
    eyebrow: 'Runs in your browser',
    title: 'Drop your CSV and see who to leave alone today.',
    subtitle:
      'The same rules Gina uses in the CRM run in this tab. Your file stays on your computer.',
    privacyBadge: 'File not uploaded',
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
        ? 'bg-[#176544] text-[#FAFAF5]'
        : 'bg-amber-100 text-amber-950'
      : tone === 'blocked'
        ? 'bg-rose-100 text-rose-950'
        : 'bg-[#EEF3E2] text-[#0E4334]';

  return (
    <li className="rounded-xl bg-[#FAFAF5] border border-[#0E4334]/8 p-3.5 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm text-[#0E4334]">{item.name}</span>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${pillClass}`}>
          {tone === 'action'
            ? item.priority === 'High'
              ? UI[lang].priorityHigh
              : UI[lang].priorityNormal
            : labels[lang].classification[item.classification]}
        </span>
      </div>
      <p className="font-mono text-[11px] text-[#0E4334]/70 tabular-nums">
        {item.medianIntervalDays !== null ? `${item.medianIntervalDays}d` : '—'} ·{' '}
        {item.recencyDays}d · {item.ratio !== null ? `${item.ratio.toFixed(2)}x` : '—'} ·{' '}
        {labels[lang].consentTitle}: {labels[lang].consent[item.consent]}
      </p>
      <p className="text-xs text-[#0E4334]/80 leading-relaxed">{item.reason}</p>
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

  const { queue, errors } = lang === 'en' ? toEnglish(result) : result;
  const notices = [...errors, ...queue.warnings];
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
    const summary = renderQueueWhatsApp(result, undefined, lang);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const downloadHtml = () => {
    const html = renderQueueHtml(result, lang);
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
      <div className="bg-[#ffffff] rounded-[24px] p-5 sm:p-6 md:p-8 border border-[#0E4334]/10 shadow-xs space-y-6">
        {/* Header + Zero-Network Badge */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#176544]">
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden />
              {t.eyebrow}
            </p>
            <h2
              id="csv-lab-title"
              className="font-display text-2xl sm:text-3xl md:text-4xl text-[#0E4334] tracking-tight leading-tight"
            >
              {t.title}
            </h2>
            <p className="text-sm md:text-base text-[#0E4334]/75 leading-relaxed">{t.subtitle}</p>
          </div>

          <div className="inline-flex items-center gap-2 self-start lg:self-auto px-3.5 py-2 rounded-full bg-[#0E4334] text-[#CFE98B] text-xs font-mono font-bold">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>{t.privacyBadge}</span>
            <span className="text-[#FAFAF5]/70 tabular-nums">({elapsedMs} {t.speedUnit})</span>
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
                ? 'border-[#176544] bg-[#EEF3E2]'
                : 'border-[#0E4334]/20 bg-[#FAFAF5]/70 hover:border-[#176544]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <div className="w-12 h-12 rounded-2xl bg-[#176544] text-[#FAFAF5] flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" aria-hidden />
            </div>
            <div className="text-center sm:text-left space-y-1">
              <p className="text-sm font-bold text-[#0E4334]">{t.dropTitle}</p>
              <p className="text-xs text-[#0E4334]/70">{t.dropHint}</p>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#EEF3E2] border border-[#176544]/15 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#0E4334]">{t.samplePrefix}</p>
              <div className="flex flex-wrap gap-2">
                {SAMPLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => loadSample(s)}
                    aria-pressed={activeSampleId === s.id}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer ${
                      activeSampleId === s.id
                        ? 'bg-[#176544] text-[#FAFAF5] border-[#176544]'
                        : 'bg-white text-[#0E4334] border-[#0E4334]/12 hover:border-[#176544]/40'
                    }`}
                  >
                    {lang === 'en' ? s.labelEn : s.labelPt}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-start gap-2 text-xs font-semibold text-[#0E4334] cursor-pointer select-none pt-2 border-t border-[#176544]/15">
              <input
                type="checkbox"
                checked={requireProof}
                onChange={(e) => setRequireProof(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#176544] cursor-pointer"
              />
              <span>{t.requireProofLabel}</span>
            </label>
          </div>
        </div>

        {/* Inverted Hero Metrics */}
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#0E4334] text-[#FAFAF5] p-4 border border-[#89BE3D]/30">
            <dt className="inline-flex items-center gap-1.5 text-xs font-bold text-[#CFE98B]">
              <VolumeX className="w-3.5 h-3.5" aria-hidden />
              {t.sparedLabel}
            </dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-[#FAFAF5]">{sparedCount}</dd>
            <p className="mt-1 text-[11px] text-[#E6F3D2]/80">{t.sparedHint}</p>
          </div>
          <div className="rounded-2xl bg-[#EEF3E2] p-4 border border-[#176544]/20">
            <dt className="text-xs font-bold text-[#0E4334]">{t.actionableLabel}</dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-[#176544]">
              {queue.actionable.length}
            </dd>
            <p className="mt-1 text-[11px] text-[#0E4334]/70">{t.actionableHint}</p>
          </div>
          <div className="rounded-2xl bg-rose-50 p-4 border border-rose-200">
            <dt className="text-xs font-bold text-rose-900">{t.blockedLabel}</dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-rose-800">
              {queue.blocked.length}
            </dd>
            <p className="mt-1 text-[11px] text-rose-900/75">{t.blockedHint}</p>
          </div>
          <div className="rounded-2xl bg-[#FAFAF5] p-4 border border-[#0E4334]/10">
            <dt className="text-xs font-bold text-[#0E4334]/75">{t.evaluatedLabel}</dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums text-[#0E4334]">
              {queue.customerCount}
            </dd>
            <p className="mt-1 text-[11px] font-mono text-[#0E4334]/65">{queue.referenceDate}</p>
          </div>
        </dl>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs font-bold text-[#176544] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden />
            {t.invariantNote}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copySummary()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#176544] hover:bg-[#0E4334] text-[#FAFAF5] text-xs font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
              {copied ? t.copied : t.copyWa}
            </button>
            <button
              type="button"
              onClick={downloadHtml}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAFAF5] hover:bg-[#EEF3E2] text-[#0E4334] border border-[#0E4334]/12 text-xs font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#176544]" aria-hidden />
              {t.downloadHtml}
            </button>
          </div>
        </div>

        {/* 3 Decision Piles */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Actionable */}
          <div className="rounded-2xl border border-[#176544]/20 p-4 space-y-3 bg-white">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#176544]">
              {t.colActionable} ({queue.actionable.length})
            </h3>
            {queue.actionable.length === 0 ? (
              <p className="text-xs text-[#0E4334]/70">{t.emptyActionable}</p>
            ) : (
              <ul className="space-y-2.5">
                {queue.actionable.map((item) => (
                  <QueueRow key={item.customerId} item={item} tone="action" lang={lang} />
                ))}
              </ul>
            )}
          </div>

          {/* Silent */}
          <div className="rounded-2xl border border-[#0E4334]/10 p-4 space-y-3 bg-white">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0E4334]/75">
              {t.colSilent} ({queue.silent.length})
            </h3>
            {queue.silent.length === 0 ? (
              <p className="text-xs text-[#0E4334]/70">{t.emptySilent}</p>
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
              <p className="text-xs text-[#0E4334]/70">{t.emptyBlocked}</p>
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
        {(notices.length > 0 || queue.dataIssues.length > 0) && (
          <section role="status">
            {result.skippedRows > 0 && <p>{lang === 'en' ? 'Rows skipped' : 'Linhas ignoradas'}: {result.skippedRows}</p>}
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-950">
                <ShieldAlert className="w-4 h-4" aria-hidden />
                {t.warningsTitle} ({notices.length + queue.dataIssues.length})
              </p>
              <ul className="space-y-1 text-xs text-amber-950/90 list-disc pl-5">
                {queue.dataIssues.map(item => <li key={item.customerId}>{item.name}: {item.reason}</li>)}
                {notices.map((w, i) => (
                  <li key={i}>{w.line !== null && `${lang === 'en' ? 'Row' : 'Linha'} ${w.line}: `}{w.message}</li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </section>
  );
};
