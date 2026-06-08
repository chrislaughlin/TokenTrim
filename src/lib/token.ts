import type { TokenEstimate } from './types';

const MODEL_FACTORS: Record<string, number> = {
  gemini: 0.28,
  openai: 0.3,
  claude: 0.26
};

const DEFAULT_FACTOR = 0.3;

export function estimateTokens(text: string, modelId: string): TokenEstimate {
  const normalized = text.trim();

  if (!normalized) {
    return { tokens: 0, density: 0 };
  }

  const factor = MODEL_FACTORS[modelId] ?? DEFAULT_FACTOR;
  const charCount = normalized.length;
  const wordCount = normalized.split(/\s+/).filter(Boolean).length;
  const punctuationWeight = (normalized.match(/[^\w\s]/g) ?? []).length * 0.25;
  const lineWeight = Math.max(1, normalized.split('\n').length) * 0.7;
  const rawEstimate = charCount * factor + wordCount * 0.8 + punctuationWeight + lineWeight;
  const tokens = Math.max(1, Math.round(rawEstimate));
  return {
    tokens,
    density: tokens / charCount
  };
}
