/** Locale-aware paths. Kept apart from the dictionaries so client scripts can use them cheaply. */
import { defaultLocale, isLocale, type Locale } from "./config";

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
