import { localizePath, useTranslations, type Locale } from "../../i18n";
import { apps, type AppId } from "./apps";

export interface LauncherItem {
  id: AppId;
  label: string;
  /** Apps that are also pages link to them, so they work without JavaScript. */
  href?: string;
}

export function launchers(locale: Locale, ids: readonly AppId[]): LauncherItem[] {
  const t = useTranslations(locale);
  return ids.map((id) => {
    const route = apps[id].route;
    return { id, label: t.os.apps[id], href: route ? localizePath(route, locale) : undefined };
  });
}
