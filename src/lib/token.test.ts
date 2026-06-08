import { describe, expect, it } from 'vitest';
import { estimateTokens } from './token';

describe('estimateTokens', () => {
  it('returns zero for empty content', () => {
    expect(estimateTokens('   ', 'gpt-4.1').tokens).toBe(0);
  });

  it('gives different estimates for different calibrated models', () => {
    const text = Array.from({ length: 18 }, (_, index) => `Error ${index}: something bad happened on line 42`).join(' ');
    const standard = estimateTokens(text, 'gemini').tokens;
    const mini = estimateTokens(text, 'openai').tokens;

    expect(standard).toBeGreaterThan(0);
    expect(mini).toBeGreaterThan(0);
    expect(Math.abs(standard - mini)).toBeGreaterThan(0);
  });
});
