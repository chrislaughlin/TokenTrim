import type { PricingProfile } from './types';

export const pricingProfiles: PricingProfile[] = [
  {
    id: 'gemini',
    label: 'Gemini',
    description: 'Google Gemini pricing for broad prompt cleanup.',
    inputUsdPerMillion: 2
  },
  {
    id: 'openai',
    label: 'Open AI',
    description: 'OpenAI pricing for general-purpose prompt trimming.',
    inputUsdPerMillion: 0.4
  },
  {
    id: 'claude',
    label: 'Claude',
    description: 'Anthropic Claude pricing for longer mixed logs.',
    inputUsdPerMillion: 0.8
  }
];

export const defaultPricingProfileId: PricingProfile['id'] = 'openai';
