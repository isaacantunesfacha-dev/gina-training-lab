import type { GinaStructuredResponse, RubricEvaluation, Scenario } from '../types/crm';
import type { ClientResult, TrainingClientPort } from '../application/ports/clientGateway';

export function createHttpTrainingClient(fetchImpl: typeof fetch = fetch): TrainingClientPort {
  return {
    async generateGinaResponse(
      scenario: Scenario,
      signal?: AbortSignal,
    ): Promise<ClientResult<GinaStructuredResponse>> {
      try {
        const res = await fetchImpl('/api/train/gina-response', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scenario }),
          signal,
        });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          return {
            ok: false,
            error: {
              code: errorData.code,
              message: errorData.error || errorData.details || `Erro do servidor (${res.status})`,
            },
          };
        }
        const data = (await res.json()) as GinaStructuredResponse;
        return { ok: true, data };
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return {
            ok: false,
            error: {
              code: 'timeout',
              message: 'Tempo limite esgotado (timeout de 25s). A requisição foi cancelada.',
            },
          };
        }
        const message = err instanceof Error ? err.message : 'Serviço temporariamente indisponível.';
        return { ok: false, error: { message: message || 'Serviço temporariamente indisponível.' } };
      }
    },

    async evaluatePractice(
      scenario: Scenario,
      userSubmission: string,
      signal?: AbortSignal,
    ): Promise<ClientResult<RubricEvaluation>> {
      try {
        const res = await fetchImpl('/api/train/evaluate-practice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scenario, userSubmission }),
          signal,
        });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          return {
            ok: false,
            error: {
              code: errorData.code,
              message: errorData.error || errorData.details || `Erro do servidor (${res.status})`,
            },
          };
        }
        const data = (await res.json()) as RubricEvaluation;
        return { ok: true, data };
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return {
            ok: false,
            error: {
              code: 'timeout',
              message: 'Tempo limite esgotado (timeout de 25s). Tente novamente.',
            },
          };
        }
        const message = err instanceof Error ? err.message : 'Serviço de avaliação indisponível no momento.';
        return { ok: false, error: { message: message || 'Serviço de avaliação indisponível no momento.' } };
      }
    },
  };
}
