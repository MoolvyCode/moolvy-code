import type { BackendKind } from '../types';

export const PRESETS: Record<BackendKind, { label: string; baseUrl: string }> = {
  ollama: { label: 'Ollama', baseUrl: 'http://localhost:11434/v1' },
  lmstudio: { label: 'LM Studio', baseUrl: 'http://localhost:1234/v1' },
  llamacpp: { label: 'llama.cpp', baseUrl: 'http://localhost:8080/v1' },
  custom: { label: 'Custom', baseUrl: 'http://localhost:8000/v1' },
};
