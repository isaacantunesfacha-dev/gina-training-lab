import React from 'react';
import { Activity, ArrowRight, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import type { Lang } from '../welcome/analyzeSignup';

export type DemoTab = 'tests' | 'seismograph' | 'arena' | 'csv' | 'welcome' | 'rhythm';

/** Os modos da Gina, os mesmos do case no Behance. */
type Mode = 'intake' | 'organize' | 'connect' | 'complete';

/** demo null: a etapa faz parte do método, mas ainda não tem demonstração. */
// Pose da Gina para cada etapa da jornada.
const MODE_ART: Record<Mode, string> = {
  intake: '/gina/gina.svg',
  organize: '/gina/gina-review.svg',
  connect: '/gina/gina-waiting.svg',
  complete: '/gina/gina-approved.svg',
};

const STEP_META: { demo: DemoTab | null; mode: Mode }[] = [
  { demo: 'welcome', mode: 'intake' },
  { demo: 'arena', mode: 'intake' },
  { demo: 'welcome', mode: 'organize' },
  { demo: 'welcome', mode: 'connect' },
  { demo: 'csv', mode: 'connect' },
  { demo: 'seismograph', mode: 'complete' },
];

const TEXT = {
  pt: {
    mode: { intake: 'Receber', organize: 'Organizar', connect: 'Conectar', complete: 'Concluir' } as Record<Mode, string>,
    demo: {
      tests: 'Ver testes',
      seismograph: 'Abrir Sismógrafo de Ritmo',
      arena: 'Tentar enganar a Gina',
      csv: 'Testar com CSV local',
      welcome: 'Ver demo de boas-vindas',
      rhythm: 'Ver demo na Salesforce',
    } as Record<DemoTab, string>,
    noDemo: 'Entra no diagnóstico',
    steps: [
      ['Cadastro', 'Alguém se cadastra no site, no balcão ou pelo Instagram.'],
      ['Prova de consentimento', 'Quando aceitou, qual texto e por qual canal. Sem prova — ou sob ataque — ninguém recebe nada.'],
      ['Relatório do cadastro', 'Nome, WhatsApp, e-mail e cadastro repetido: o que falta, a Gina aponta.'],
      ['Boas-vindas', 'A equipe revisa um rascunho para o canal autorizado pela pessoa.'],
      ['Fila local sem CRM caro', 'Solte sua planilha CSV no navegador (0 KB na rede) e saia com a fila priorizada do dono.'],
      ['Ritmo de recompra', 'Mediana por cliente: em dia (silêncio), janela exata (1.5x–3.0x), VIP pessoal ou descanso de 90 dias.'],
    ],
    alt: 'Gina, a mascote verde do método, sentada com o queixo apoiado na mão',
    eyebrow: 'Gina Intell · CRM Determinístico & Governança',
    title: 'O agente de CRM que sabe quando ficar quieto.',
    intro:
      'A Gina compara o histórico de compras com as permissões de cada cliente. Quando alguém precisa de atenção, a equipe recebe uma sugestão para revisar. A Gina não envia mensagens.',
    proofs: [
      ['0', 'mensagens autônomas (por arquitetura)'],
      ['10', 'etapas de decisão'],
      ['0 KB', 'de dados do CSV enviados ao servidor'],
    ],
    ctaPrimary: 'Explorar Sismógrafo de Ritmo',
    ctaArena: 'Tentar enganar a Gina',
    ctaCsv: 'Testar meu CSV local',
    byline: [
      'Método criado por ',
      ', consultor de CRM e lifecycle. Nos últimos dois anos, analista de CRM no SBT, uma das maiores emissoras de TV aberta do Brasil.',
    ],
  },
  en: {
    mode: { intake: 'Receive', organize: 'Organize', connect: 'Connect', complete: 'Complete' } as Record<Mode, string>,
    demo: {
      tests: 'View tests',
      seismograph: 'Open Rhythm Seismograph',
      arena: 'Try to trick Gina',
      csv: 'Test with local CSV',
      welcome: 'See welcome demo',
      rhythm: 'See Salesforce demo',
    } as Record<DemoTab, string>,
    noDemo: 'Covered in the checkup',
    steps: [
      ['Signup', 'Someone signs up on your site, at the counter or through Instagram.'],
      ['Proof of consent', 'When they opted in, what they agreed to and on which channel. No proof — or under attack — zero contact.'],
      ['Signup report', "Name, WhatsApp, email and duplicate records: whatever's missing, Gina flags it."],
      ['Welcome', 'The team reviews a draft for a channel the customer approved.'],
      ['Zero-upload CSV queue', 'Drop a purchase CSV in your browser (0 KB sent over the network) and get a prioritized owner queue.'],
      ['Repeat-purchase rhythm', 'Per-customer median cadence: on track (silence), exact window (1.5x–3.0x), personal VIP or 90-day rest.'],
    ],
    alt: "Gina, the method's green mascot, sitting with her chin on her hand",
    eyebrow: 'Gina Intell · Deterministic CRM & Governance',
    title: 'The CRM agent that knows when to stay quiet.',
    intro:
      'Gina checks purchase history and contact preferences. When a customer needs attention, the team gets a suggestion to review. Gina never sends messages.',
    proofs: [
      ['0', 'autonomous customer messages (by design)'],
      ['10', 'decision stages'],
      ['0 KB', 'of CSV data uploaded'],
    ],
    ctaPrimary: 'Explore Rhythm Seismograph',
    ctaArena: 'Try to trick Gina',
    ctaCsv: 'Drop a local CSV',
    byline: [
      'Method created by ',
      ", a CRM and lifecycle consultant. For the last two years, a CRM analyst at SBT, one of Brazil's largest free-to-air TV networks.",
    ],
  },
};

export const JourneyMap: React.FC<{ lang: Lang; onOpenDemo: (tab: DemoTab) => void }> = ({ lang, onOpenDemo }) => {
  const t = TEXT[lang];
  return (
    <section
      className="bg-[#176544] text-[#FAFAF5] rounded-[24px] p-6 md:p-10 overflow-hidden shadow-xs"
      aria-labelledby="jornada-titulo"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-6 md:gap-10">
        <img
          src="/gina/gina.svg"
          alt={t.alt}
          width={320}
          height={400}
          fetchPriority="high"
          className="w-24 md:w-36 h-auto shrink-0 self-center md:self-auto drop-shadow-[0_12px_24px_rgba(6,31,22,0.35)]"
        />
        <div className="space-y-4 min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-[#E6F3D2]">{t.eyebrow}</p>
          <h2
            id="jornada-titulo"
            className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.08] tracking-tight text-balance"
          >
            {t.title}
          </h2>
          <p className="text-sm md:text-base text-[#E6F3D2] max-w-2xl leading-relaxed">{t.intro}</p>

          {/* Direct Launch Buttons for the 3 Signature Labs */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenDemo('seismograph')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-11 rounded-full bg-[#FAFAF5] hover:bg-white text-[#0E4334] text-xs sm:text-sm font-extrabold shadow-sm transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Activity className="w-4 h-4 text-[#176544]" aria-hidden />
              {t.ctaPrimary}
            </button>
            <button
              type="button"
              onClick={() => onOpenDemo('arena')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-11 rounded-full bg-[#0E4334] hover:bg-[#0d3325] text-[#CFE98B] border border-[#89BE3D]/40 text-xs sm:text-sm font-extrabold shadow-sm transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" aria-hidden />
              {t.ctaArena}
            </button>
            <button
              type="button"
              onClick={() => onOpenDemo('csv')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-11 rounded-full bg-[#89BE3D]/20 hover:bg-[#89BE3D]/30 text-[#FAFAF5] border border-[#E6F3D2]/35 text-xs sm:text-sm font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#CFE98B]" aria-hidden />
              {t.ctaCsv}
            </button>
          </div>

          {/* 3 Architectural Proof Signals */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 max-w-2xl">
            {t.proofs.map(([metric, desc]) => (
              <div
                key={metric + desc}
                className="rounded-xl bg-[#0E4334]/30 border border-[#E6F3D2]/20 px-3.5 py-2.5"
              >
                <dt className="font-mono text-lg font-extrabold tabular-nums text-[#CFE98B] leading-none">
                  {metric}
                </dt>
                <dd className="mt-1 text-[11px] font-medium text-[#E6F3D2]/90 leading-snug">{desc}</dd>
              </div>
            ))}
          </dl>

          <p className="text-xs md:text-sm text-[#FAFAF5]/90 max-w-2xl leading-relaxed border-l-2 border-[#89BE3D] pl-3">
            {t.byline[0]}
            <strong className="font-bold">Isaac Antunes</strong>
            {t.byline[1]}
          </p>
        </div>
      </div>

      <ol className="mt-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
        {t.steps.map(([title, text], i) => {
          const { demo, mode } = STEP_META[i];
          return (
            <li
              key={title}
              className="relative rounded-2xl bg-[#FAFAF5]/8 border border-[#E6F3D2]/20 p-4 md:p-5 flex flex-col gap-2"
            >
              <div className="flex items-center gap-3">
                <span
                  className="w-8 h-8 shrink-0 rounded-full bg-[#89BE3D] text-[#0E4334] font-bold text-sm flex items-center justify-center"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <h2 className="font-bold text-base leading-tight flex-1">{title}</h2>
                <span className="inline-flex items-center gap-1 shrink-0 rounded-full bg-[#0E4334]/30 pl-1 pr-2.5 py-0.5 text-[11px] font-bold text-[#E6F3D2]">
                  <img
                    src={MODE_ART[mode]}
                    alt=""
                    width={20}
                    height={20}
                    loading="lazy"
                    className="w-5 h-5 object-contain"
                  />
                  {t.mode[mode]}
                </span>
              </div>
              <p className="text-[13px] text-[#E6F3D2] leading-relaxed">{text}</p>
              {demo ? (
                <button
                  type="button"
                  onClick={() => onOpenDemo(demo)}
                  className="mt-auto self-start inline-flex items-center gap-1 min-h-11 lg:min-h-6 text-xs font-bold text-[#CFE98B] hover:text-[#FAFAF5] underline-offset-2 hover:underline cursor-pointer"
                >
                  {t.demo[demo]} <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                </button>
              ) : (
                <span className="mt-auto self-start text-xs font-bold text-[#E6F3D2]/70">{t.noDemo}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};
