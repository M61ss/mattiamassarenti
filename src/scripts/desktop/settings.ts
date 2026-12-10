/**
 * The visitor's display settings. Each one is stored in localStorage and
 * shown as an attribute on <html>; the inline script in DesktopLayout applies
 * the stored values before first paint, so there is no flash.
 */

export const settingValues = {
  glow: ["full", "low"],
  motion: ["system", "reduced"],
  wallpaper: ["hologram", "minimal"],
} as const;

export type SettingName = keyof typeof settingValues;
export type SettingValue<K extends SettingName> = (typeof settingValues)[K][number];

const root = document.documentElement;

export function getSetting<K extends SettingName>(name: K): SettingValue<K> {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(name);
  } catch {
    // Storage unavailable: defaults apply.
  }
  const values = settingValues[name] as readonly string[];
  return (stored && values.includes(stored) ? stored : values[0]) as SettingValue<K>;
}

function apply(name: SettingName, value: string) {
  if (name === "glow") {
    if (value === "low") root.dataset.glow = "low";
    else delete root.dataset.glow;
  } else if (name === "motion") {
    root.classList.toggle("reduce-motion", value === "reduced");
  } else if (name === "wallpaper") {
    if (value === "minimal") root.dataset.wallpaper = "minimal";
    else delete root.dataset.wallpaper;
    document.dispatchEvent(new CustomEvent("desktop:wallpaper", { detail: value }));
  }
}

/** Apply a setting, remember it, and tell anything showing it (the Settings window). */
export function setSetting<K extends SettingName>(name: K, value: SettingValue<K>) {
  try {
    localStorage.setItem(name, value);
  } catch {
    // Not persisted; applies to this page.
  }
  apply(name, value);
  document.dispatchEvent(new CustomEvent("desktop:setting", { detail: { name, value } }));
}

export const reducedMotion = () =>
  root.classList.contains("reduce-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
