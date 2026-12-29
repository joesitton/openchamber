import { getCurrentIntlLocale } from '@/lib/i18n';

export const formatNumber = (value: number): string => value.toLocaleString(getCurrentIntlLocale());
