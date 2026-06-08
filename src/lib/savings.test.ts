import { describe, expect, it } from 'vitest';
import { calculateSavings } from './savings';

describe('calculateSavings', () => {
  it('calculates token and dollar savings from before/after counts', () => {
    const report = calculateSavings(1000, 250, 2);

    expect(report.beforeTokens).toBe(1000);
    expect(report.afterTokens).toBe(250);
    expect(report.savedTokens).toBe(750);
    expect(report.savingsRate).toBe(0.75);
    expect(report.savingsScore).toBe(75);
    expect(report.estimatedUsdSaved).toBeCloseTo(0.0015);
  });

  it('guards against negative or inverted inputs', () => {
    const report = calculateSavings(-10, 40, 2);

    expect(report.beforeTokens).toBe(0);
    expect(report.afterTokens).toBe(0);
    expect(report.savedTokens).toBe(0);
  });
});
