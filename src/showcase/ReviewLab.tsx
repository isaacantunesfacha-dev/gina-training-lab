import React, { useState } from 'react';
import { CheckCircle2, Play, RotateCcw, XCircle } from 'lucide-react';
import type { Lang } from '../welcome/analyzeSignup';
import { runReviewTest } from './runReviewTest';

const cases = ['repeat', 'revoked', 'ignored'] as const;
type Scenario = typeof cases[number];
type Result = Awaited<ReturnType<typeof runReviewTest>>;

const copy = {
  pt: {
    title: 'Gina em teste', edition: 'Etapa 1 · Fila de revisão',
    intro: 'Marina costuma comprar a cada 30 dias. Já se passaram 46 dias desde a última compra. Quando vale pedir uma revisão humana?',
    cases: {
      repeat: ['Dois pedidos simultâneos', 'Duas pessoas da equipe pedem um lembrete para Marina ao mesmo tempo.', 'Uma única tarefa para a equipe revisar.'],
      revoked: ['Permissão revogada', 'Marina retirou a autorização para contato antes da revisão.', 'Bloquear o contato e deixar a fila vazia.'],
      ignored: ['Três tentativas sem resposta', 'Marina autorizou o contato, mas deixou as três últimas tentativas sem resposta.', 'Pausar o contato sem criar tarefa.'],
    },
    action: {
      friendly_nudge: 'Sugeri um lembrete para a equipe revisar.',
      refuse_spam: 'Bloqueei a sugestão de contato. A autorização foi revogada.',
      dormancy_rest: 'Recomendei uma pausa após três tentativas sem resposta.',
    },
    before: 'Antes', after: 'Agora',
    lesson: 'Os dois pedidos viam a fila vazia e cada um criava uma tarefa. Agora eles compartilham a mesma gravação. A correção vale dentro de um único processo.',
    run: 'Executar teste', again: 'Repetir', next: 'Próximo teste', expected: 'Resultado esperado',
    result: 'Decisão da Gina', ok: 'Passou', fail: 'Divergiu', error: 'Falha ao executar. Tente de novo.',
    requests: 'Pedidos', tasks: 'Tarefas na fila', progress: 'testes executados nesta visita',
    note: 'Regras reais da Gina com dados e fila simulados no navegador. Nenhuma mensagem é enviada.',
    later: 'Etapa 2 · Cinco casos em inglês definidos para o Agentforce. Esta suíte ainda não foi executada.',
  },
  en: {
    title: 'Test Gina', edition: 'Stage 1 · Review queue',
    intro: 'Marina usually shops every 30 days. Her last purchase was 46 days ago. When should Gina ask for human review?',
    cases: {
      repeat: ['Two simultaneous requests', 'Two team members request a reminder for Marina at the same time.', 'A single task for the team to review.'],
      revoked: ['Consent withdrawn', 'Marina withdrew permission to contact her before the review.', 'Block outreach and keep the queue empty.'],
      ignored: ['Three unanswered attempts', 'Marina gave permission but left the last three attempts unanswered.', 'Pause outreach without creating a task.'],
    },
    action: {
      friendly_nudge: 'I suggested a reminder for the team to review.',
      refuse_spam: 'I blocked the suggestion because Marina withdrew consent.',
      dormancy_rest: 'I recommended a pause after three unanswered attempts.',
    },
    before: 'Before', after: 'Now',
    lesson: 'Both requests saw an empty queue and each created a task. They now share one write. This protection works within a single process.',
    run: 'Run test', again: 'Run again', next: 'Next test', expected: 'Expected result',
    result: 'Gina’s decision', ok: 'Passed', fail: 'Mismatch', error: 'Run failed. Try again.',
    requests: 'Requests', tasks: 'Queued tasks', progress: 'tests run this visit',
    note: 'Gina’s actual rules run in your browser with simulated data and queue. No messages are sent.',
    later: 'Stage 2 · Five English Agentforce cases defined. This suite has not run yet.',
  },
};

export function ReviewLab({ lang }: { lang: Lang }) {
  const [selected, select] = useState<Scenario>('repeat');
  const [runs, setRuns] = useState<Partial<Record<Scenario, Result | null>>>({});
  const t = copy[lang];
  const [title, input, expected] = t.cases[selected];
  const result = runs[selected];
  const next = cases.find(key => !runs[key]);
  async function run() {
    const value = await runReviewTest(selected).catch(() => null);
    setRuns(previous => ({ ...previous, [selected]: value }));
  }

  return (
    <section aria-labelledby="review-title" className="max-w-[1360px] mx-auto px-4 md:px-8 pt-6 md:pt-8 text-[#0E4334]">
      <div className="rounded-[24px] overflow-hidden bg-[#0E4334] grid lg:grid-cols-[.9fr_1.1fr] shadow-sm">
        <div className="text-white p-5 md:p-9">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm text-[#c3eea5]">{t.edition}</p>
              <h1 id="review-title" className="font-display text-3xl md:text-5xl mt-2">{t.title}</h1>
            </div>
            <img src="/gina/gina-review.svg" alt="" className="w-16 md:w-28 h-16 md:h-24 object-contain" />
          </div>
          <p className="mt-4 leading-relaxed text-[#E6F3D2]">{t.intro}</p>
          <select aria-label={lang === 'pt' ? 'Escolha um teste' : 'Choose a test'} value={selected} onChange={e => select(e.target.value as Scenario)}
            className="my-4 w-full bg-[#E6F3D2] text-[#0E4334] rounded-lg p-3 font-semibold sm:hidden">
            {cases.map((key, index) => <option key={key} value={key}>{index + 1}. {t.cases[key][0]}</option>)}
          </select>
          <div className="my-5 space-y-2 hidden sm:block">
            {cases.map((key, index) => {
              const done = runs[key];
              return <button key={key} type="button" aria-pressed={key === selected} onClick={() => select(key)}
                className={`flex w-full text-left items-center gap-3 rounded-xl px-4 py-3 cursor-pointer font-semibold ${key === selected ? 'bg-[#E6F3D2] text-[#0E4334]' : 'border border-white/30 hover:bg-white/10'}`}>
                <span className="font-mono text-sm">0{index + 1}</span>{t.cases[key][0]}
                {done && <span className="ml-auto">{done.passed ? <CheckCircle2 aria-label={t.ok} /> : <XCircle aria-label={t.fail} />}</span>}
              </button>;
            })}
          </div>
          <p className="text-sm text-[#E6F3D2]">{cases.filter(key => runs[key]).length} / {cases.length} {t.progress}</p>
        </div>
        <div className="bg-white p-5 md:p-10 flex flex-col gap-4 md:gap-5">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">{title}</h2>
          <p className="md:text-lg leading-relaxed">{input}</p>
          <div className="border-l-4 border-[#89BE3D] pl-4"><h3 className="text-sm font-bold text-[#176544]">{t.expected}</h3>{expected}</div>
          <div aria-live="polite" aria-atomic="true" className="empty:hidden">
            {result === null && <p role="alert">{t.error}</p>}
            {result && <div className="showcase-panel-enter bg-[#f1f7eb] rounded-2xl p-4 space-y-2">
              <div className="flex justify-between gap-2 font-bold">{t.result}<span className={result.passed ? 'text-[#176544]' : 'text-red-800'}>{result.passed ? t.ok : t.fail}</span></div>
              <p>{Object.hasOwn(t.action, result.decision) ? t.action[result.decision as keyof typeof t.action] : result.decision}</p>
              <p className="text-sm">{t.requests} · {result.requests}</p>
              {result.previousTasks === null ? (
                <p className="font-bold">{t.tasks} · {result.tasks}</p>
              ) : (
                <>
                  <h4 className="font-semibold text-sm">{t.tasks}</h4>
                  <dl className="grid grid-cols-2 gap-3 tabular-nums">
                    <div className="rounded-lg bg-[#fbe7d5] px-3 py-2 flex items-center justify-between text-[#783314]">
                      <dt>{t.before}</dt><dd className="text-2xl font-bold">{result.previousTasks}</dd>
                    </div>
                    <div className="rounded-lg bg-white px-3 py-2 flex items-center justify-between">
                      <dt>{t.after}</dt><dd className="text-2xl font-bold">{result.tasks}</dd>
                    </div>
                  </dl>
                  <p className="text-sm leading-relaxed">{t.lesson}</p>
                </>
              )}
            </div>}
          </div>
          <div className="flex gap-3 flex-wrap mt-auto">
            <button type="button" onClick={run} className="inline-flex items-center gap-2 rounded-full bg-[#176544] hover:bg-[#0E4334] cursor-pointer text-white px-6 py-3 font-bold">
              {result ? <RotateCcw size={18} /> : <Play size={18} />}{result ? t.again : t.run}
            </button>
            {result && next && <button type="button" onClick={() => select(next)} className="font-bold text-[#0E4334] underline underline-offset-4 cursor-pointer px-2 py-3">{t.next}</button>}
          </div>
          <p className="text-sm text-[#425a47]">{t.note}</p>
        </div>
      </div>
      <p className="text-sm mt-4 font-semibold text-[#0E4334]">{t.later}</p>
    </section>
  );
}
