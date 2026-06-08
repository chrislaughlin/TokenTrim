export function formatTokenCount(value: number): string {
  return new Intl.NumberFormat('en-GB').format(value);
}

export function formatUsd(value: number): string {
  if (value === 0) {
    return '$0.00';
  }

  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
