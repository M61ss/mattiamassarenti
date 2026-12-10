import { localeTags, locales, type Locale } from "./config";
import { en, type Dictionary } from "./en";
import { it } from "./it";
import { localizePath } from "./paths";

export * from "./config";
export * from "./paths";
export type { Dictionary };

export const dictionaries: Record<Locale, Dictionary> = { en, it };

export const useTranslations = (locale: Locale): Dictionary => dictionaries[locale];

/** Replace {name} placeholders. Unknown placeholders are left untouched. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** Pick the right language from a localized content field. */
export const pick = <T>(value: Record<Locale, T>, locale: Locale): T => value[locale];

export const alternates = (path: string) => locales.map((locale) => ({ locale, href: localizePath(path, locale) }));

export const formatNumber = (value: number, locale: Locale, options?: Intl.NumberFormatOptions): string =>
  new Intl.NumberFormat(localeTags[locale].intl, options).format(value);

export const formatList = (items: string[], locale: Locale): string =>
  new Intl.ListFormat(localeTags[locale].intl, {
    style: "long",
    type: "conjunction",
  }).format(items);
