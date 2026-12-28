import { getCurrentIntlLocale } from '@/lib/i18n';

export const formatForkDate = (iso: string) => (
  new Intl.DateTimeFormat(getCurrentIntlLocale(), { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(iso))
);

export const formatForkMonth = (month: string) => (
  new Intl.DateTimeFormat(getCurrentIntlLocale(), { year: 'numeric', month: 'long' }).format(new Date(`${month}-01T00:00:00`))
);
