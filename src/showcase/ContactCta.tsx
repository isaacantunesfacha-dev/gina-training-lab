import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Lang } from '../welcome/analyzeSignup';
import { PROJECT_URL } from './contact';

const TEXT = {
  pt: {
    offer: 'Sugira um caso de teste, sem dados pessoais',
    alt: 'Gina sorrindo de olhos fechados',
    title: 'Que cenário de CRM a Gina deveria testar?',
    body: 'As sugestões no GitHub são públicas. Descreva o cenário sem incluir nomes, contatos ou outros dados pessoais.',
  },
  en: {
    offer: 'Suggest a test case, without personal data',
    alt: 'Gina smiling with her eyes closed',
    title: 'What CRM scenario should Gina test?',
    body: 'GitHub issues are public. Describe the scenario without names, contact details, or other personal data.',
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
          href={PROJECT_URL + '/issues/new'} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#176544] hover:bg-[#0E4334] text-[#FAFAF5] text-sm font-bold transition-colors"
        >
          {lang === 'pt' ? 'Sugerir no GitHub' : 'Suggest on GitHub'} <ArrowUpRight className="w-4 h-4" aria-hidden />
        </a>
      </div>
    </section>
  );
};
