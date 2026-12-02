/**
 * Answerers turn a question plus retrieved snippets into an answer with citations.
 *
 * - extractive: offline and deterministic. It returns the snippet that best
 *   overlaps the question, verbatim, or abstains. It is the floor any model must
 *   beat and the arm CI runs, so the harness itself is tested without a network.
 * - gemini: a live model, used only when `allowNetwork` is set and
 *   GEMINI_API_KEY is in the environment. Never called by `npm test`.
 */
import { performance } from 'node:perf_hooks';
import { tokenize } from './retriever';
import type { Answer, Answerer, AnswerRequest, ArmConfig } from './types';

const ABSTAIN_TEXT = 'Não sei: as fontes que recebi não trazem essa informação.';
const estimateTokens = (text: string) => Math.ceil(text.length / 4);

export function extractiveAnswerer({ topK = 3, minOverlap = 0.5 }: { topK?: number; minOverlap?: number } = {}): Answerer {
  return {
    id: `extractive:top${topK}:overlap${minOverlap}`,
    offline: true,
    async answer({ question, context }: AnswerRequest): Promise<Answer> {
      const started = performance.now();
      const query = new Set(tokenize(question));
      let best: { id: string; text: string; overlap: number } | null = null;
      for (const snippet of context.slice(0, topK)) {
        const tokens = new Set(tokenize(snippet.text));
        const overlap = [...query].filter((token) => tokens.has(token)).length / (query.size || 1);
        if (!best || overlap > best.overlap) best = { id: snippet.id, text: snippet.text, overlap };
      }
      const abstained = !best || best.overlap < minOverlap;
      const text = abstained ? ABSTAIN_TEXT : best!.text;
      const prompt = question + context.map((s) => s.text).join('\n');
      return {
        text,
        cited: abstained ? [] : [best!.id],
        abstained,
        usage: { inputTokens: estimateTokens(prompt), outputTokens: estimateTokens(text), measured: false },
        latencyMs: performance.now() - started,
      };
    },
  };
}

const SYSTEM = [
  'Você responde perguntas de pré-venda usando SOMENTE os trechos fornecidos.',
  'Cada trecho tem um id entre colchetes. Cite os ids que sustentam a resposta.',
  'Se os trechos não trazem a resposta, não invente: marque abstained=true e diga que não sabe.',
  'Responda em português do Brasil, em no máximo duas frases.',
].join('\n');

export function geminiAnswerer(model: string, { allowNetwork = false } = {}): Answerer {
  return {
    id: `gemini:${model}`,
    offline: false,
    async answer({ question, context }: AnswerRequest): Promise<Answer> {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!allowNetwork) throw new Error('gemini answerer needs --live; refusing to call the network');
      if (!apiKey) throw new Error('GEMINI_API_KEY is not set in the environment');
      const { GoogleGenAI, Type } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });
      const contents = `${context.map((s) => `[${s.id}] ${s.text}`).join('\n')}\n\nPergunta: ${question}`;
      const started = performance.now();
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: SYSTEM,
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              cited_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
              abstained: { type: Type.BOOLEAN },
            },
            required: ['answer', 'cited_ids', 'abstained'],
          },
        },
      });
      const latencyMs = performance.now() - started;
      let parsed: { answer?: string; cited_ids?: string[]; abstained?: boolean } = {};
      try {
        parsed = JSON.parse(response.text ?? '{}');
      } catch {
        parsed = { answer: response.text ?? '', cited_ids: [], abstained: false };
      }
      const meta = response.usageMetadata;
      const text = String(parsed.answer ?? '');
      return {
        text,
        cited: (parsed.cited_ids ?? []).filter((id) => context.some((s) => s.id === id)),
        abstained: Boolean(parsed.abstained),
        usage: meta?.promptTokenCount
          ? { inputTokens: meta.promptTokenCount, outputTokens: meta.candidatesTokenCount ?? 0, measured: true }
          : { inputTokens: estimateTokens(SYSTEM + contents), outputTokens: estimateTokens(text), measured: false },
        latencyMs,
      };
    },
  };
}

export function answererFor(arm: ArmConfig, options: { allowNetwork?: boolean } = {}): Answerer {
  if (arm.provider === 'extractive') return extractiveAnswerer({ topK: arm.topK ?? 3, minOverlap: arm.minOverlap ?? 0.5 });
  if (arm.provider === 'gemini') return geminiAnswerer(arm.model, options);
  throw new Error(`unknown provider ${(arm as ArmConfig).provider}`);
}
