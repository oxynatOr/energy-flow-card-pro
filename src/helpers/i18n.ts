import { de } from '../i18n/de';
import { en, type Messages } from '../i18n/en';
import { nl } from '../i18n/nl';

/** Available languages. A new language is one file in `src/i18n/` and one line here. */
export const LANGUAGES: Record<string, Messages> = { en, nl, de };

function dictionaryFor(language?: string): Partial<Record<string, string>> {
  const code = language?.toLowerCase().replace('_', '-') ?? '';
  return LANGUAGES[code] ?? LANGUAGES[code.split('-')[0]!] ?? en;
}

/**
 * Returns the text for `key` in the Home Assistant language. `de-CH` uses `de`; unknown languages and keys
 * fall back to English and then to the key itself. `{name}` is replaced with `params.name`.
 */
export function t(key: string, language?: string, params?: Record<string, string | number>): string {
  const text = dictionaryFor(language)[key] ?? (en as Partial<Record<string, string>>)[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/** Reads the active Home Assistant frontend language. `locale.language` wins, `language` is the fallback. */
export function hassLanguage(hass?: { language?: string; locale?: { language?: string } }): string | undefined {
  return hass?.locale?.language ?? hass?.language;
}

/** Page language (Home Assistant sets `<html lang>`), for texts needed before `hass` is available. */
export function documentLanguage(): string | undefined {
  return typeof document === 'undefined' ? undefined : document.documentElement.lang || undefined;
}
