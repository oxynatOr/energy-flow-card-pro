import { de } from '../i18n/de';
import { en, type Messages } from '../i18n/en';
import { nl } from '../i18n/nl';

/** Beschikbare talen. Een nieuwe taal is een bestand in `src/i18n/` en een regel hier. */
export const LANGUAGES: Record<string, Messages> = { en, nl, de };

function dictionaryFor(language?: string): Partial<Record<string, string>> {
  const code = language?.toLowerCase().replace('_', '-') ?? '';
  return LANGUAGES[code] ?? LANGUAGES[code.split('-')[0]!] ?? en;
}

/**
 * Geeft de tekst voor `key` in de taal van Home Assistant. `de-CH` gebruikt `de`; onbekende talen en sleutels
 * vallen terug op het Engels en daarna op de sleutel zelf. `{naam}` wordt vervangen door `params.naam`.
 */
export function t(key: string, language?: string, params?: Record<string, string | number>): string {
  const text = dictionaryFor(language)[key] ?? (en as Partial<Record<string, string>>)[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/** Leest de actieve frontendtaal van Home Assistant. `locale.language` krijgt voorrang, met `language` als fallback. */
export function hassLanguage(hass?: { language?: string; locale?: { language?: string } }): string | undefined {
  return hass?.locale?.language ?? hass?.language;
}

/** Taal van de pagina (Home Assistant zet `<html lang>`), voor teksten die nodig zijn vóórdat `hass` er is. */
export function documentLanguage(): string | undefined {
  return typeof document === 'undefined' ? undefined : document.documentElement.lang || undefined;
}
