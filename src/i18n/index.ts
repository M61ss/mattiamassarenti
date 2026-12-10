import { defaultLocale, isLocale, localeTags, locales, type Locale } from "./config";
import { en, type Dictionary } from "./en";
import { it } from "./it";

export * from "./config";
export type { Dictionary };

export const dictionaries: Record<Locale, Dictionary> = { en, it };

export const useTranslations = (locale: Locale): Dictionary => dictionaries[locale];

/** Replace {name} placeholders. Unknown placeholders are left untouched. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** Pick the right language from a localized content field. */
export const pick = <T>(value: Record<Locale, T>, locale: Locale): T => value[locale];

/** Locale of a pathname: "/it/about" -> "it", "/about" -> "en". */
export function localeFromPath(pathname: string): Locale {
  const first = pathname.split("/").filter(Boolean)[0];
  return isLocale(first) ? first : defaultLocale;
}

/** Remove the locale prefix: "/it/projects/x" -> "/projects/x". */
export function stripLocale(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  if (isLocale(parts[0]) && parts[0] !== defaultLocale) parts.shift();
  return `/${parts.join("/")}`;
}

/** Build a localized path from a locale-neutral one: ("/about", "it") -> "/it/about". */
export function localizePath(path: string, locale: Locale): string {
  const clean = stripLocale(path);
  if (locale === defaultLocale) return clean;
  return clean === "/" ? `/${locale}/` : `/${locale}${clean}`;
}

/** The same page in another language. */
export const switchLocalePath = (pathname: string, target: Locale): string =>
  localizePath(stripLocale(pathname), target);

export const alternates = (path: string) => locales.map((locale) => ({ locale, href: localizePath(path, locale) }));

export const formatNumber = (value: number, locale: Locale, options?: Intl.NumberFormatOptions): string =>
  new Intl.NumberFormat(localeTags[locale].intl, options).format(value);

export const formatList = (items: string[], locale: Locale): string =>
  new Intl.ListFormat(localeTags[locale].intl, {
    style: "long",
    type: "conjunction",
  }).format(items);
