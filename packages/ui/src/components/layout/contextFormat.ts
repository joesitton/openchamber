import { getCurrentIntlLocale } from '@/lib/i18n';
import { formatCompactNumber } from '@/lib/numberFormat';

export const formatNumber = (value: number): string => value.toLocaleString(getCurrentIntlLocale());

export const formatTokens = (tokens: number): string => formatCompactNumber(Math.round(tokens));

export const formatShare = (share: number): string => {
  if (share < 0.001) return '<0.1%';
  return share < 0.01 ? `${(share * 100).toFixed(1)}%` : `${Math.round(share * 100)}%`;
};
