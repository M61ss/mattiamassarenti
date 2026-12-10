/**
 * Everything on the desktop around the windows themselves: launchers and
 * links, menus, the clock, settings, the recycle bin, printing the résumé,
 * restarting, keyboard shortcuts and J.A.R.V.I.S.
 */
import { isLocale, type Locale } from "../../i18n/config";
import { localeFromPath, localizePath, stripLocale } from "../../i18n/paths";
import { isAppId, type WindowId } from "../../lib/desktop/apps";
import { hiddenBottom, keyboardThreshold } from "../../lib/assistant/viewport";
import type { Shell } from "../assistant/shell";
import { createDrawer } from "./drawer";
import { makeWayForWindows } from "./icons";
import { getSetting, reducedMotion, setSetting, settingValues, type SettingName } from "./settings";
import { createWindowManager, isPhoneDialog, phoneQuery } from "./wm";

const html = document.documentElement;
const body = document.body;
const locale: Locale = isLocale(html.lang) ? html.lang : "en";
const wm = createWindowManager();

/* ---------- toast ---------- */

const toastEl = document.querySelector<HTMLElement>("[data-toast]");
let toastTimer = 0;
/**
 * A short message from J.A.R.V.I.S. at the top of the screen or, given an
 * anchor, right under it (above it if there is no room below).
 */
function toast(text: string, ms = 5000, anchor: HTMLElement | null = null) {
  if (!toastEl) return;
  window.clearTimeout(toastTimer);
  toastEl.textContent = text;
  toastEl.classList.toggle("is-anchored", Boolean(anchor));
  if (anchor) {
    const box = anchor.getBoundingClientRect();
    const gap = 8;
    const below = box.bottom + gap + toastEl.offsetHeight <= window.innerHeight - 4;
    toastEl.style.left = `${box.left + box.width / 2}px`;
    toastEl.style.top = below ? `${box.bottom + gap}px` : "auto";
    toastEl.style.bottom = below ? "auto" : `${window.innerHeight - box.top + gap}px`;
  } else ["left", "top", "bottom"].forEach((side) => toastEl.style.removeProperty(side));
  toastEl.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove("is-visible");
    toastTimer = window.setTimeout(() => (toastEl.textContent = ""), 400);
  }, ms);
}

/* ---------- J.A.R.V.I.S. ---------- */

let shell: Shell | null = null;
let shellLoading: Promise<Shell | null> | null = null;

function loadShell(): Promise<Shell | null> {
  shellLoading ??= import("../assistant/shell").then(({ createShell }) => {
    const root = document.querySelector<HTMLElement>("[data-jarvis]");
    if (!root) return null;
    shell = createShell(root, {
      navigate(path) {
        if (!wm.openPath(path)) location.assign(localizePath(stripLocale(path), locale));
      },
      switchLocale(path) {
        location.assign(path);
      },
    });
    return shell;
  });
  return shellLoading;
}

// The prompt can be typed into before the shell has loaded: hold the line
// (never let the browser submit the form itself) and send it once it is ready.
document.addEventListener("submit", (event) => {
  const form = event.target as HTMLFormElement;
  if (shell || !form.matches("[data-jarvis] [data-form]")) return;
  event.preventDefault();
  void loadShell().then(() => form.requestSubmit());
});

wm.on("open", (id) => {
  if (id === "jarvis") void loadShell().then((s) => s?.activate(wm.isActive("jarvis")));
  if (id === "settings") syncSettings();
});

const drawer = createDrawer(wm, () => void loadShell().then((s) => s?.activate(true)));
makeWayForWindows(wm);

/** The "Ask J.A.R.V.I.S." bar on screen: in the dock while it shows, else under the core. */
const visibleAsk = () =>
  [...document.querySelectorAll<HTMLElement>("[data-ask]")].find((el) => el.getClientRects().length > 0) ?? null;

/**
 * Ask J.A.R.V.I.S. There is one terminal, wherever it is: on a phone it is a
 * dialog; on a wider screen it slides up from the "Ask" bar, unless it has
 * been pulled off into a window, which then comes forward instead.
 */
function askJarvis(source?: HTMLElement | null, toggle = true) {
  if (phoneQuery.matches || !drawer) {
    if (toggle && !source && wm.isActive("jarvis")) wm.minimize("jarvis");
    else wm.open("jarvis", { from: source });
    return;
  }
  if (wm.has("jarvis")) {
    if (toggle && wm.isActive("jarvis") && !source) wm.minimize("jarvis");
    else {
      const wasOpen = wm.isOpen("jarvis");
      wm.open("jarvis", { from: source });
      if (wasOpen) flash(document.querySelector<HTMLElement>('section[data-window="jarvis"]'));
    }
    return;
  }
  if (drawer.isOpen) {
    if (toggle) drawer.close({ restoreFocus: true });
    return;
  }
  const anchor = source?.closest<HTMLElement>("[data-ask]") ?? visibleAsk();
  if (anchor) drawer.open(anchor);
  else wm.open("jarvis", { from: source });
}

/** A brief glow, to show where the window already open is. */
function flash(el: HTMLElement | null) {
  if (!el || reducedMotion()) return;
  el.animate(
    [
      {
        boxShadow:
          "inset 0 0 0 1px rgb(79 210 255 / 0.9), 0 0 0 4px rgb(79 210 255 / 0.25), 0 0 48px rgb(79 210 255 / 0.35)",
      },
      { boxShadow: getComputedStyle(el).boxShadow },
    ],
    { duration: 700, easing: "ease-out" },
  );
}

phoneQuery.addEventListener("change", () => drawer?.close({ animate: false }));

/* ---------- commands ---------- */

function run(command: string, source?: HTMLElement | null) {
  if (command.startsWith("open:")) {
    const id = command.slice(5);
    if (isAppId(id)) wm.open(id, { from: source });
    return;
  }
  switch (command) {
    case "ask":
      askJarvis(source);
      break;
    case "arrange":
      wm.arrange();
      break;
    case "show-desktop":
    case "home":
      wm.showDesktop();
      break;
    case "wallpaper":
      setSetting("wallpaper", getSetting("wallpaper") === "hologram" ? "minimal" : "hologram");
      break;
    case "reset-layout":
      wm.resetLayout();
      break;
    case "print":
      printResume();
      break;
    case "restart":
      restart();
      break;
    case "shutdown":
      shutdown();
      break;
  }
}

/* ---------- clicks: launchers, links, commands ---------- */

const modified = (event: MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

document.addEventListener("click", (event) => {
  const target = event.target as Element | null;
  if (!target || event.defaultPrevented) return;

  const command = target.closest<HTMLElement>("[data-command]");
  if (command?.dataset.command) {
    event.preventDefault();
    closeMenus(false);
    run(command.dataset.command, command);
    return;
  }

  const launcher = target.closest<HTMLElement>("[data-open]");
  if (launcher?.dataset.open && !(launcher instanceof HTMLAnchorElement && modified(event))) {
    event.preventDefault();
    wm.open(launcher.dataset.open as WindowId, { from: launcher });
    return;
  }

  const switcher = target.closest<HTMLAnchorElement>("a[data-set-locale]");
  if (switcher?.dataset.setLocale) {
    try {
      localStorage.setItem("preferred-locale", switcher.dataset.setLocale);
    } catch {
      // Not remembered; the switch still happens.
    }
    return;
  }

  const link = target.closest<HTMLAnchorElement>("a[href]");
  if (!link || modified(event) || link.target || link.hasAttribute("download")) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.hash || url.search) return;
  if (localeFromPath(url.pathname) !== localeFromPath(location.pathname)) return;
  if (stripLocale(url.pathname) === "/") {
    // "Back to the desktop": close the window the link is in, or clear the desktop.
    event.preventDefault();
    const win = link.closest<HTMLElement>("[data-window]")?.dataset.window as WindowId | undefined;
    if (win) wm.close(win);
    else wm.showDesktop();
    return;
  }
  if (wm.openPath(url.pathname, { from: link })) event.preventDefault();
});

/* ---------- menus ---------- */

const menuButton = document.querySelector<HTMLElement>('[data-menu-button="system"]');
const menus = document.querySelectorAll<HTMLElement>("[data-menu]");
let menuReturn: HTMLElement | null = null;

function closeMenus(restoreFocus = true) {
  let wasOpen = false;
  menus.forEach((menu) => {
    if (!menu.hidden) wasOpen = true;
    menu.hidden = true;
  });
  menuButton?.setAttribute("aria-expanded", "false");
  if (wasOpen && restoreFocus) menuReturn?.focus({ preventScroll: true });
  menuReturn = null;
}

function openMenu(menu: HTMLElement, x: number, y: number, from: HTMLElement | null) {
  closeMenus(false);
  menuReturn = from ?? (document.activeElement as HTMLElement | null);
  menu.hidden = false;
  const box = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(6, Math.min(x, window.innerWidth - box.width - 6))}px`;
  menu.style.top = `${Math.max(6, Math.min(y, window.innerHeight - box.height - 6))}px`;
  menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
}

menuButton?.addEventListener("click", (event) => {
  event.stopPropagation();
  const menu = document.querySelector<HTMLElement>('[data-menu="system"]');
  if (!menu) return;
  if (!menu.hidden) return closeMenus();
  const box = menuButton.getBoundingClientRect();
  openMenu(menu, box.left, box.bottom + 6, menuButton);
  menuButton.setAttribute("aria-expanded", "true");
});

document.addEventListener("contextmenu", (event) => {
  const target = event.target as Element;
  // Only on the desktop itself: windows, links and fields keep the browser's menu.
  if (!target.closest(".desktop") || target.closest(".window, a, input, textarea, [data-open]")) return;
  if (phoneQuery.matches) return;
  event.preventDefault();
  const menu = document.querySelector<HTMLElement>('[data-menu="context"]');
  if (menu) openMenu(menu, event.clientX, event.clientY, null);
});

document.addEventListener("pointerdown", (event) => {
  if (!(event.target as Element).closest("[data-menu], [data-menu-button]")) closeMenus(false);
});

menus.forEach((menu) => {
  menu.addEventListener("keydown", (event) => {
    const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => items[(i + items.length) % items.length]?.focus();
    if (event.key === "ArrowDown") go(index + 1);
    else if (event.key === "ArrowUp") go(index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(items.length - 1);
    else if (event.key === "Escape") closeMenus();
    else if (event.key === "Tab") closeMenus(false);
    else return;
    if (event.key !== "Tab") event.preventDefault();
  });
});

/* ---------- clock and uptime ---------- */

const timeZone = body.dataset.timeZone ?? "Europe/Rome";
const started = performance.timeOrigin;
const pad = (n: number) => String(n).padStart(2, "0");
const clockFormat = (seconds: boolean) =>
  new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: seconds ? "2-digit" : undefined,
    hour12: false,
  });
const longClock = clockFormat(true);
const shortClock = clockFormat(false);
const dateFormat = new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", {
  timeZone,
  weekday: "short",
  day: "numeric",
  month: "short",
});
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
function tick() {
  const now = new Date();
  const elapsed = Math.floor((Date.now() - started) / 1000);
  const uptime = `${pad(Math.floor(elapsed / 3600))}:${pad(Math.floor(elapsed / 60) % 60)}:${pad(elapsed % 60)}`;
  const set = (name: string, text: string) =>
    document.querySelectorAll<HTMLElement>(`[data-readout="${name}"]`).forEach((el) => {
      if (el.textContent !== text) el.textContent = text;
    });
  set("clock", longClock.format(now));
  set("clock-short", shortClock.format(now));
  set("uptime", uptime);
  set("date", capitalize(dateFormat.format(now)));
}
tick();
window.setInterval(tick, 1000);

/* ---------- settings ---------- */

function syncSettings() {
  document.querySelectorAll<HTMLInputElement>("input[data-setting]").forEach((input) => {
    const name = input.dataset.setting as SettingName;
    input.checked = getSetting(name) === input.value;
  });
}
document.addEventListener("change", (event) => {
  const input = event.target as HTMLInputElement;
  const name = input.dataset?.setting as SettingName | undefined;
  if (!name || !(name in settingValues) || !input.checked) return;
  setSetting(name, input.value as never);
});
document.addEventListener("desktop:setting", syncSettings);

/* ---------- recycle bin ---------- */

document.addEventListener("click", (event) => {
  const file = (event.target as Element).closest<HTMLElement>("[data-trash-note]");
  const out = file?.closest("[data-trash]")?.querySelector<HTMLElement>("[data-trash-text]");
  if (!file || !out) return;
  file
    .closest("[data-trash]")
    ?.querySelectorAll("[aria-pressed]")
    .forEach((each) => each.removeAttribute("aria-pressed"));
  if (file.classList.contains("trash-file")) file.setAttribute("aria-pressed", "true");
  out.textContent = file.dataset.trashNote ?? "";
});

/* ---------- printing the résumé ---------- */

let printRoot: HTMLElement | null = null;
function preparePrint(): boolean {
  const sheet = document.querySelector<HTMLElement>('section[data-window="resume"]:not([hidden]) [data-print-sheet]');
  if (!sheet) return false;
  printRoot?.remove();
  printRoot = document.createElement("div");
  printRoot.className = "print-root";
  printRoot.append(sheet.cloneNode(true));
  body.append(printRoot);
  html.classList.add("printing");
  return true;
}
function cleanUpPrint() {
  html.classList.remove("printing");
  printRoot?.remove();
  printRoot = null;
}
function printResume() {
  if (!wm.isOpen("resume")) wm.open("resume");
  if (preparePrint()) window.print();
}
window.addEventListener("beforeprint", () => {
  if (!printRoot && wm.isActive("resume")) preparePrint();
});
window.addEventListener("afterprint", cleanUpPrint);

/* ---------- restart and shut down ---------- */

/** Resolves once the boot overlay, if any, has gone. */
function bootDone(): Promise<void> {
  return new Promise((resolve) => {
    if (!html.classList.contains("booting")) return resolve();
    const observer = new MutationObserver(() => {
      if (html.classList.contains("booting")) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });
  });
}

function greetWithJarvis() {
  // He never opens by himself: a terminal popping up on arrival only gets in
  // the way. He says he is there, and waits to be called.
  // On phones every message already sits just above the bar.
  toast(body.dataset.standby ?? "", 3000, phoneQuery.matches ? null : visibleAsk());
}

function restart() {
  closeMenus(false);
  wm.resetLayout();
  document.dispatchEvent(new CustomEvent("desktop:boot"));
  void bootDone().then(greetWithJarvis);
}

const shutdownEl = document.querySelector<HTMLElement>("[data-shutdown]");
function shutdown() {
  closeMenus(false);
  const line = shutdownEl?.querySelector<HTMLElement>("[data-shutdown-line]");
  if (!shutdownEl || !line) return restart();
  const text = body.dataset.shutdownLine ?? "";
  shutdownEl.hidden = false;
  line.textContent = "";
  let i = 0;
  const type = () => {
    line.textContent = text.slice(0, (i += 2));
    if (i < text.length) window.setTimeout(type, 24);
    else
      window.setTimeout(() => {
        shutdownEl.hidden = true;
        restart();
      }, 1600);
  };
  type();
}

/* ---------- keyboard ---------- */

document.addEventListener("keydown", (event) => {
  const typing = (event.target as Element).closest("input, textarea, [contenteditable]");
  const toggle = (event.key === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "`" && !typing);
  if (toggle) {
    event.preventDefault();
    askJarvis();
  } else if (event.key === "Escape") {
    if (html.classList.contains("jarvis-dialog")) wm.close("jarvis");
    else if (drawer?.isOpen) drawer.close({ restoreFocus: true });
    else closeMenus();
  }
});

/* ---------- phones: keep the active app above the keyboard ---------- */

const visual = window.visualViewport;
let fitFrame = 0;
function fitToKeyboard() {
  fitFrame = 0;
  const hidden = visual && phoneQuery.matches ? hiddenBottom(window.innerHeight, visual) : 0;
  if (!visual || hidden < keyboardThreshold) {
    html.classList.remove("has-keyboard");
    html.style.removeProperty("--visible-top");
    html.style.removeProperty("--visible-height");
    return;
  }
  html.style.setProperty("--visible-top", `${Math.round(visual.offsetTop)}px`);
  html.style.setProperty("--visible-height", `${Math.round(visual.height)}px`);
  html.classList.add("has-keyboard");
}
const scheduleFit = () => (fitFrame ||= requestAnimationFrame(fitToKeyboard));
visual?.addEventListener("resize", scheduleFit);
visual?.addEventListener("scroll", scheduleFit);
document.addEventListener("focusin", scheduleFit);
document.addEventListener("focusout", scheduleFit);

/* ---------- phones: J.A.R.V.I.S. as a dialog, and a button in the corner ---------- */

// On phones he is a dialog near the top of the screen over a blurred page,
// clear of the keyboard; the rest of the page is inert until he is closed.
// Over an app, the "Ask J.A.R.V.I.S." bar shrinks into a round button in the
// corner and the bubble above it says for a few seconds that he is still there.
const jarvisWindow = document.querySelector<HTMLElement>('section[data-window="jarvis"]');
const backdrop = document.querySelector<HTMLElement>("[data-jarvis-backdrop]");
const askBar = document.querySelector<HTMLElement>(".dock-search");
const nudge = document.querySelector<HTMLElement>("[data-nudge]");
const nudgeText = nudge?.querySelector<HTMLElement>("[data-nudge-text]");
const nudgeMs = 5000;
let nudgeTimer = 0;
let hadApp = html.classList.contains("has-app");

function hideNudge() {
  window.clearTimeout(nudgeTimer);
  nudge?.classList.remove("is-visible");
  askBar?.classList.remove("is-arriving");
}

function showNudge() {
  if (!nudge || !nudgeText || !askBar) return;
  hideNudge();
  // Same words as the welcome message: never show both at once.
  window.clearTimeout(toastTimer);
  toastEl?.classList.remove("is-visible");
  void askBar.offsetWidth; // restart the pulse
  askBar.classList.add("is-arriving");
  nudgeText.textContent = body.dataset.standby ?? "";
  nudge.classList.add("is-visible");
  nudgeTimer = window.setTimeout(() => {
    nudge.classList.remove("is-visible");
    askBar.classList.remove("is-arriving");
    // Clear the text once it has faded, so the status is not read out again.
    nudgeTimer = window.setTimeout(() => (nudgeText.textContent = ""), 600);
  }, nudgeMs);
}

function syncPhoneJarvis() {
  const dialog = isPhoneDialog("jarvis") && wm.isOpen("jarvis");
  const changed = html.classList.contains("jarvis-dialog") !== dialog;
  // Also while it stays open: a window opened from the terminal (goto) goes behind it.
  if (changed || dialog) {
    html.classList.toggle("jarvis-dialog", dialog);
    if (jarvisWindow) {
      if (dialog) {
        jarvisWindow.setAttribute("role", "dialog");
        jarvisWindow.setAttribute("aria-modal", "true");
      } else {
        jarvisWindow.removeAttribute("role");
        jarvisWindow.removeAttribute("aria-modal");
      }
    }
    const behind = [
      ...document.querySelectorAll<HTMLElement>(
        '.topbar, .dock, .homebar, .wallpaper, .desk-icons, [data-lang-hint], section[data-window]:not([data-window="jarvis"])',
      ),
    ];
    behind.forEach((el) => (el.inert = dialog));
    if (dialog) hideNudge();
  }
  // Opening an app turns the bar into the corner button: he says he is still there.
  const hasApp = html.classList.contains("has-app");
  if (phoneQuery.matches && hasApp && !hadApp && !dialog) {
    window.setTimeout(() => {
      if (html.classList.contains("has-app") && !html.classList.contains("jarvis-dialog")) showNudge();
    }, 450);
  }
  if (!hasApp) hideNudge();
  hadApp = hasApp;
}

wm.onChange(syncPhoneJarvis);
phoneQuery.addEventListener("change", syncPhoneJarvis);
backdrop?.addEventListener("click", () => wm.close("jarvis"));
nudge?.addEventListener("click", () => askJarvis(askBar, false));

/* ---------- start ---------- */

const firstVisit = wm.start();
if (firstVisit) void bootDone().then(greetWithJarvis);
html.classList.add("desktop-ready");
