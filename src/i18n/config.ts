export const locales = ["en", "it"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const localeNames: Record<Locale, string> = {
  en: "English",
  it: "Italiano",
};
/** BCP 47 tags for Intl formatting and Open Graph. */
export const localeTags: Record<Locale, { intl: string; og: string }> = {
  en: { intl: "en-GB", og: "en_GB" },
  it: { intl: "it-IT", og: "it_IT" },
};

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && (locales as readonly string[]).includes(value);
