import { es, type TranslationDictionary } from './es';
import { en } from './en';

export type { TranslationDictionary };
export type LocaleCode = 'es' | 'en';

export const DEFAULT_LOCALE: LocaleCode = 'es';

export const DICTIONARIES: Record<LocaleCode, TranslationDictionary> = {
  es,
  en,
};

export function getDictionary(locale: LocaleCode): TranslationDictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function formatMessage(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match;
  });
}

export function formatCurrencyCents(
  amountCents: number,
  currency: string,
  locale: LocaleCode,
): string {
  const intlLocale = locale === 'es' ? 'es-419' : 'en-US';
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency,
    maximumFractionDigits: amountCents % 100 === 0 ? 0 : 2,
  }).format(amountCents / 100);
}

export function formatDateTime(isoUtc: string, locale: LocaleCode, timezone?: string): string {
  const intlLocale = locale === 'es' ? 'es-419' : 'en-US';
  try {
    return new Intl.DateTimeFormat(intlLocale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(new Date(isoUtc));
  } catch {
    return isoUtc;
  }
}
