export type CleanupRuleKey =
  | 'ansi'
  | 'timestamps'
  | 'systemLogEnvelope'
  | 'prompts'
  | 'ciMarkers'
  | 'progress'
  | 'separators'
  | 'extraWhitespace';

export type PricingProfileId = 'gemini' | 'openai' | 'claude';

export type CustomPattern = {
  raw: string;
  type: 'regex' | 'substring';
};

export type CleanupOptions = {
  enabledRules: Record<CleanupRuleKey, boolean>;
  customPatterns: CustomPattern[];
};

export type CleanupChange =
  | {
      kind: 'removed';
      lineNumber: number;
      original: string;
      reason: string;
    }
  | {
      kind: 'changed';
      lineNumber: number;
      original: string;
      cleaned: string;
      reason: string;
    };

export type CleanupResult = {
  cleanedText: string;
  changes: CleanupChange[];
  removedLines: number;
  changedLines: number;
  keptLines: number;
};

export type PricingProfile = {
  id: PricingProfileId;
  label: string;
  description: string;
  inputUsdPerMillion: number;
};

export type TokenEstimate = {
  tokens: number;
  density: number;
};

export type SavingsReport = {
  beforeTokens: number;
  afterTokens: number;
  savedTokens: number;
  savingsRate: number;
  savingsScore: number;
  estimatedUsdSaved: number;
};
