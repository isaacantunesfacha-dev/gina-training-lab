import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Lang } from '../welcome/analyzeSignup';
import { PROJECT_URL, SERVICES_URL } from './contact';

const TEXT = {
  pt: {
    offer: 'Consultoria de CRM',
    alt: 'Gina sorrindo de olhos fechados',
    title: 'Quer a Gina no seu negócio?',
    body: 'Conte como você atende seus clientes hoje. A gente vê por onde começar.',
    action: 'Falar com o Isaac',
    suggest: 'Sugerir um teste no GitHub',
  },
  en: {
    offer: 'CRM consulting',
    alt: 'Gina smiling with her eyes closed',
    title: 'Want Gina in your business?',
    body: 'Tell us how you look after your customers today. We will find a good place to start.',
    action: 'Talk to Isaac',
    suggest: 'Suggest a test on GitHub',
  },
};

/** Chamada para contato ao fim da demonstração. Nenhum formulário: a vitrine não coleta dados pessoais. */
export const ContactCta: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = TEXT[lang];
  return (
    <section
      className="bg-[#ffffff] rounded-[24px] p-6 md:p-10 shadow-xs border border-[#0E4334]/8 flex flex-col lg:flex-row lg:items-center gap-6"
      aria-labelledby="contato-titulo"
    >
      <img
        src="/gina/gina-approved.svg"
        alt={t.alt}
        width={320}
        height={400}
        loading="lazy"
        className="w-20 md:w-28 h-auto shrink-0 self-center lg:self-auto"
      />
      <div className="flex-1 space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-[#176544]">{t.offer}</p>
        <h2 id="contato-titulo" className="font-display text-2xl md:text-4xl text-[#176544] tracking-tight leading-tight">
          {t.title}
        </h2>
        <p className="text-sm md:text-base text-[#0E4334]/75 max-w-2xl leading-relaxed">{t.body}</p>
      </div>
      <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 flex-wrap">
        <a
          href={SERVICES_URL[lang]} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-6 min-h-12 rounded-full bg-[#176544] hover:bg-[#0E4334] text-[#FAFAF5] text-sm font-bold transition-colors"
        >
          {t.action} <ArrowUpRight className="w-4 h-4" aria-hidden />
        </a>
        <a
          href={PROJECT_URL + '/issues/new'} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center justify-center min-h-11 px-3 text-sm text-[#176544] underline underline-offset-4 hover:text-[#0E4334]"
        >
          {t.suggest}
        </a>
      </div>
    </section>
  );
};
