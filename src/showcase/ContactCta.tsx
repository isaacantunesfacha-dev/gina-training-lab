import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Lang } from '../welcome/analyzeSignup';
import { PROJECT_URL } from './contact';

const TEXT = {
  pt: {
    offer: 'Sugira um caso de teste, sem dados pessoais',
    alt: 'Gina fazendo joinha',
    title: 'Que cenário de CRM a Gina deveria testar?',
    body: 'As sugestões no GitHub são públicas. Descreva o cenário sem incluir nomes, contatos ou outros dados pessoais.',
  },
  en: {
    offer: 'Suggest a test case, without personal data',
    alt: 'Gina giving a thumbs-up',
    title: 'What CRM scenario should Gina test?',
    body: 'GitHub issues are public. Describe the scenario without names, contact details, or other personal data.',
  },
};

/** Chamada para contato ao fim da demonstração. Nenhum formulário: a vitrine não coleta dados pessoais. */
export const ContactCta: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = TEXT[lang];
  return (
    <section
      className="bg-[#ffffff] rounded-[24px] p-6 md:p-10 shadow-xs border border-[#061f16]/8 flex flex-col lg:flex-row lg:items-center gap-6"
      aria-labelledby="contato-titulo"
    >
      <img
        src="/gina-complete.png"
        alt={t.alt}
        width={320}
        height={356}
        loading="lazy"
        className="w-20 md:w-28 h-auto shrink-0 self-center lg:self-auto"
      />
      <div className="flex-1 space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-[#1E6B2E]">{t.offer}</p>
        <h2 id="contato-titulo" className="font-['Bagel_Fat_One'] text-2xl md:text-4xl text-[#1E6B2E] tracking-tight leading-tight">
          {t.title}
        </h2>
        <p className="text-sm md:text-base text-[#061f16]/75 max-w-2xl leading-relaxed">{t.body}</p>
      </div>
      <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 flex-wrap">
        <a
          href={PROJECT_URL + '/issues/new'} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1E6B2E] hover:bg-[#14502a] text-[#f5f3ed] text-sm font-bold transition-colors"
        >
          {lang === 'pt' ? 'Sugerir no GitHub' : 'Suggest on GitHub'} <ArrowUpRight className="w-4 h-4" aria-hidden />
        </a>
      </div>
    </section>
  );
};
