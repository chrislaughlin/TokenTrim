import type { SavingsReport } from './types';

export function calculateSavings(
  beforeTokens: number,
  afterTokens: number,
  inputUsdPerMillion: number
): SavingsReport {
  const safeBefore = Math.max(0, beforeTokens);
  const safeAfter = Math.max(0, Math.min(afterTokens, safeBefore));
  const savedTokens = Math.max(0, safeBefore - safeAfter);
  const savingsRate = safeBefore === 0 ? 0 : savedTokens / safeBefore;
  const savingsScore = Math.round(savingsRate * 100);
  const estimatedUsdSaved = (savedTokens / 1_000_000) * inputUsdPerMillion;

  return {
    beforeTokens: safeBefore,
    afterTokens: safeAfter,
    savedTokens,
    savingsRate,
    savingsScore,
    estimatedUsdSaved
  };
}
