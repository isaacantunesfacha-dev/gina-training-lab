import type { TrainingHistoryRepository } from '../application/ports/clientGateway';
import {
  clearTrainingHistory,
  loadTrainingHistory,
  updateTrainingSession,
} from '../utils/storage';

export function createLocalStorageHistoryRepository(): TrainingHistoryRepository {
  return {
    loadAll: () => loadTrainingHistory(),
    update: (session) => updateTrainingSession(session),
    clear: () => clearTrainingHistory(),
  };
}
