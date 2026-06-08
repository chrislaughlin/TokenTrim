import type { CustomPattern } from './types';

export function parseCustomPatterns(text: string): CustomPattern[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((raw) => {
      const isRegex = /^\/.+\/[a-z]*$/i.test(raw);
      return {
        raw,
        type: isRegex ? 'regex' : 'substring'
      } satisfies CustomPattern;
    });
}

export function stringifyCustomPatterns(patterns: CustomPattern[]): string {
  return patterns.map((pattern) => pattern.raw).join('\n');
}
