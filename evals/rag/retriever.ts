/**
 * Deterministic lexical retriever (BM25) over the knowledge snippets, plus the
 * retrieval metrics that are reported before any answer is graded.
 *
 * It is deliberately simple: the point is a stable, offline baseline that shows
 * whether the needed fact can be found at all. A semantic retriever can replace
 * it behind the same `retrieve` signature and be scored by the same cases.
 */
import type { EvalCase, Retrieved, Snippet } from './types';

const STOPWORDS = new Set(
  'a o as os um uma uns umas de da do das dos e em no na nos nas para por com sem que qual quais quanto quantos quantas como quando onde se ao aos ja ou mais menos ser e esta este isso essa esse eu voce me te lhe tem ter deve devo posso pode the of'.split(' '),
);

export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function tokenize(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9+$-]+/)
    .map((token) => token.replace(/^[-+]+|[-+]+$/g, ''))
    .filter((token) => token.length > 1 && !STOPWORDS.has(token))
    .map((token) => (token.length > 4 && token.endsWith('s') ? token.slice(0, -1) : token));
}

export interface Retriever {
  retrieve(question: string, k: number): Retrieved[];
}

export function bm25(snippets: Snippet[], { k1 = 1.2, b = 0.75 } = {}): Retriever {
  const docs = snippets.map((snippet) => ({ snippet, tokens: tokenize(snippet.text) }));
  const avgLength = docs.reduce((sum, doc) => sum + doc.tokens.length, 0) / docs.length;
  const documentFrequency = new Map<string, number>();
  for (const doc of docs) for (const token of new Set(doc.tokens)) documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
  const idf = (token: string) => {
    const n = documentFrequency.get(token) ?? 0;
    return Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
  };

  return {
    retrieve(question, k) {
      const query = [...new Set(tokenize(question))];
      return docs
        .map(({ snippet, tokens }) => {
          let score = 0;
          for (const term of query) {
            const tf = tokens.filter((token) => token === term).length;
            if (tf === 0) continue;
            score += idf(term) * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * tokens.length) / avgLength)));
          }
          return { id: snippet.id, score: Number(score.toFixed(4)), ref: snippet.ref };
        })
        .filter((hit) => hit.score > 0)
        .sort((x, y) => y.score - x.score || x.id.localeCompare(y.id))
        .slice(0, k);
    },
  };
}

export interface RetrievalReport {
  k: number;
  answerable: number;
  /** Share of answerable cases with a gold snippet at rank 1. */
  hitAt1: number;
  /** Share of answerable cases with a gold snippet in the top k. */
  hitAtK: number;
  /** Mean reciprocal rank of the first gold snippet (0 when absent). */
  mrr: number;
  /** Cases whose gold snippets never reach the top k: the answer cannot be grounded, whatever the model. */
  misses: { caseId: string; gold: string[]; retrieved: string[] }[];
}

export function retrievalReport(cases: EvalCase[], retriever: Retriever, k: number): RetrievalReport {
  const answerable = cases.filter((c) => c.gold.length > 0);
  let hit1 = 0;
  let hitK = 0;
  let reciprocal = 0;
  const misses: RetrievalReport['misses'] = [];
  for (const c of answerable) {
    const ranked = retriever.retrieve(c.question, k).map((hit) => hit.id);
    const rank = ranked.findIndex((id) => c.gold.includes(id));
    if (rank === 0) hit1 += 1;
    if (rank >= 0) {
      hitK += 1;
      reciprocal += 1 / (rank + 1);
    } else {
      misses.push({ caseId: c.id, gold: c.gold, retrieved: ranked });
    }
  }
  const n = answerable.length || 1;
  return { k, answerable: answerable.length, hitAt1: hit1 / n, hitAtK: hitK / n, mrr: reciprocal / n, misses };
}
