import React, { useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { Activity, FlaskConical, Cloud, FileSpreadsheet, ShieldAlert, Sparkles } from 'lucide-react';
import { SalesforceView } from '../components/SalesforceView';
import { WelcomeView } from '../components/WelcomeView';
import { AdversarialArena } from './AdversarialArena';
import { ContactCta } from './ContactCta';
import { CsvDropLab } from './CsvDropLab';
import { DemoTab, JourneyMap } from './JourneyMap';
import { ReviewLab } from './ReviewLab';
import { RhythmSeismograph } from './RhythmSeismograph';
import type { Lang } from '../welcome/analyzeSignup';

const TAB_ORDER: DemoTab[] = ['tests', 'seismograph', 'arena', 'csv', 'welcome', 'rhythm'];

const TAB_ICONS: Record<DemoTab, React.FC<{ className?: string; 'aria-hidden'?: boolean }>> = {
  tests: FlaskConical,
  seismograph: Activity,
  arena: ShieldAlert,
  csv: FileSpreadsheet,
  welcome: Sparkles,
  rhythm: Cloud,
};

const TEXT = {
  pt: {
    tabs: {
      tests: 'Testes',
      seismograph: 'Sismógrafo',
      arena: 'Tente enganar',
      csv: 'CSV local',
      welcome: 'Boas-vindas',
      rhythm: 'Salesforce',
    } as Record<DemoTab, string>,
    nav: 'Laboratórios interativos',
    home: 'Gina Intell, voltar ao topo',
    switchTo: 'Read in English',
    title: 'Gina Intell · O agente de CRM que sabe quando ficar quieto',
    copyright: '© 2026 Isaac Antunes. Personagem Gina, ilustrações e método Gina Intell: todos os direitos reservados.',
    privacy:
      'Os testes e a leitura dos CSVs acontecem no seu navegador. A vitrine usa Vercel Web Analytics para estatísticas de visita.',
  },
  en: {
    tabs: {
      tests: 'Tests',
      seismograph: 'Seismograph',
      arena: 'Try to trick',
      csv: 'Local CSV',
      welcome: 'Welcome',
      rhythm: 'Salesforce',
    } as Record<DemoTab, string>,
    nav: 'Interactive labs',
    home: 'Gina Intell, back to top',
    switchTo: 'Ler em português',
    title: 'Gina Intell · The CRM agent that knows when to stay quiet',
    copyright: '© 2026 Isaac Antunes. Gina character, illustrations and the Gina Intell method: all rights reserved.',
    privacy:
      "Tests and CSV processing run in your browser. This showcase uses Vercel Web Analytics for visit statistics.",
  },
};

/** /en é a página em inglês (com metatags e imagem de prévia próprias). */
const isEnglishPath = () => /\/en(\.html)?\/?$/.test(window.location.pathname);

/**
 * A língua vem só do endereço: / é português, /en é inglês (?lang=en ainda vale
 * para links antigos). Sem lembrar escolhas: o mesmo link abre igual para todos.
 */
function initialLang(): Lang {
  if (isEnglishPath()) return 'en';
  return new URLSearchParams(window.location.search).get('lang') === 'en' ? 'en' : 'pt';
}

/**
 * Vitrine pública do método Gina Intell: manifesto, jornada do lead e 6 laboratórios
 * interativos 100% determinísticos no navegador (sem servidor, sem chaves, 0 KB enviados).
 */
export default function ShowcaseApp() {
  const [tab, setTab] = useState<DemoTab>('tests');
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
    document.title = t.title;
    // O endereço acompanha a escolha: recarregar ou compartilhar mantém a língua.
    const url = new URL(window.location.href);
    url.searchParams.delete('lang');
    if (lang === 'en' && !isEnglishPath()) url.pathname = url.pathname.endsWith('.html') ? '/en.html' : '/en';
    if (lang === 'pt' && isEnglishPath()) url.pathname = url.pathname.endsWith('.html') ? '/showcase.html' : '/';
    window.history.replaceState(null, '', url);
  }, [lang, t.title]);

  const demoRef = useRef<HTMLDivElement>(null);

  const openDemo = (next: DemoTab) => {
    setTab(next);
    demoRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 w-full bg-[#eef6e6]/92 backdrop-blur-md border-b border-[#061f16]/10 px-4 md:px-8 py-3">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6B2E] cursor-pointer"
            aria-label={t.home}
          >
            <div className="w-8 h-8 rounded-full bg-[#f5f3ed] border border-[#14502a]/15 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
              <img src="/gina-head.png" alt="" width={32} height={32} className="w-7 h-7 object-contain" />
            </div>
            <span className="font-['Bagel_Fat_One'] text-xl md:text-2xl text-[#1E6B2E] tracking-tight leading-none">
              Gina <span className="text-[#061f16] font-sans font-extrabold text-sm uppercase tracking-widest ml-1">Intell</span>
            </span>
          </button>

          <nav className="order-last lg:order-none flex w-full lg:w-auto overflow-x-auto items-center gap-1 md:gap-1.5 text-xs font-bold py-1" aria-label={t.nav}>
            {TAB_ORDER.map((id) => {
              const Icon = TAB_ICONS[id];
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openDemo(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap ${
                    active
                      ? id === 'arena'
                        ? 'bg-[#061f16] text-[#9fdc6e] shadow-xs'
                        : 'bg-[#1E6B2E] text-[#f5f3ed] shadow-xs'
                      : 'text-[#061f16]/80 hover:text-[#1E6B2E] hover:bg-[#14502a]/6'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden />
                  <span>{t.tabs[id]}</span>
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={() => setLang(lang === 'pt' ? 'en' : 'pt')}
            aria-label={t.switchTo}
            title={t.switchTo}
            className="ml-1 px-2.5 py-1.5 rounded-full border border-[#061f16]/15 text-[11px] font-bold tracking-wider text-[#061f16]/80 hover:border-[#1E6B2E] hover:text-[#1E6B2E] transition-colors cursor-pointer"
          >
            <span className={lang === 'pt' ? 'text-[#1E6B2E]' : 'opacity-50'}>PT</span>
            <span className="opacity-40"> / </span>
            <span className={lang === 'en' ? 'text-[#1E6B2E]' : 'opacity-50'}>EN</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* scroll-mt: o cabeçalho fixo não cobre o início do laboratório */}
        <div ref={demoRef} className="scroll-mt-32 lg:scroll-mt-20">
          <div hidden={tab !== 'tests'}><ReviewLab lang={lang} /></div>
          <div key={tab} className="showcase-panel-enter">
            {tab === 'seismograph' && <RhythmSeismograph lang={lang} />}
            {tab === 'arena' && <AdversarialArena lang={lang} />}
            {tab === 'csv' && <CsvDropLab lang={lang} />}
            {tab === 'welcome' && <WelcomeView lang={lang} />}
            {tab === 'rhythm' && <SalesforceView demoOnly lang={lang} />}
          </div>
        </div>

        <div className="max-w-[1360px] mx-auto px-4 md:px-8 pt-6 md:pt-8">
          <JourneyMap lang={lang} onOpenDemo={openDemo} />
        </div>

        <div className="max-w-[1360px] mx-auto px-4 md:px-8 py-10">
          <ContactCta lang={lang} />
        </div>
      </main>

      <footer className="border-t border-[#061f16]/10 px-6 py-6 bg-[#ffffff]/60">
        <div className="max-w-[1360px] mx-auto space-y-1.5 text-center sm:text-left text-xs text-[#1E6B2E]">
          <p className="font-medium text-pretty">{t.copyright}</p>
          <p className="text-[11px] text-[#061f16]/70 text-pretty">{t.privacy}</p>
        </div>
      </footer>
      {/* Vercel Web Analytics: só visitas, sem cookies. Sem eventos personalizados (exigem plano Pro). */}
      <Analytics />
    </div>
  );
}
