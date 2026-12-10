import type { TransitionBeforeSwapEvent } from "astro:transitions/client";
import { navigate } from "astro:transitions/client";
import { dictionaries, format } from "../../i18n";
import { isLocale, type Locale } from "../../i18n/config";
import { ask } from "../../lib/assistant/client";
import {
  argumentCandidates,
  commandArity,
  runCommand,
  toPlainText,
  visibleCommandNames,
  type Effect,
  type Line,
  type Segment,
} from "../../lib/assistant/commands";
import type { ShellData } from "../../lib/assistant/data";
import { fallbackMessage } from "../../lib/assistant/fallback";
import { linkify } from "../../lib/assistant/linkify";
import { complete, parseInput } from "../../lib/assistant/parser";
import { hiddenBottom, keyboardThreshold } from "../../lib/assistant/viewport";
import type { ChatMessage } from "../../lib/assistant/validate";
import { limits } from "../../lib/assistant/validate";

type Entry = { kind: "input"; text: string } | { kind: "output"; lines: Line[] };

interface State {
  open: boolean;
  greeted: boolean;
  history: string[];
  transcript: Entry[];
  conversation: ChatMessage[];
}

export interface Shell {
  /** Open the floating terminal, or focus the docked one. */
  open(): void;
  close(): void;
  toggle(): void;
  readonly isOpen: boolean;
}

const storageKey = "assistant:v1";
const nudgeMs = 5000;
const maxTranscript = 120;
const maxHistory = 50;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const currentLocale = (): Locale => {
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : "en";
};

function loadState(): State {
  const empty: State = {
    open: false,
    greeted: false,
    history: [],
    transcript: [],
    conversation: [],
  };
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as Partial<State> | null;
    return saved ? { ...empty, ...saved } : empty;
  } catch {
    return empty;
  }
}

export function createShell(root: HTMLElement): Shell {
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const launcher = $<HTMLButtonElement>("[data-launcher]");
  const panel = $<HTMLElement>("[data-panel]");
  const screen = $<HTMLElement>("[data-screen]");
  const log = $<HTMLElement>("[data-log]");
  const form = $<HTMLFormElement>("[data-form]");
  const input = $<HTMLInputElement>("[data-input]");
  const live = $<HTMLElement>("[data-live]");
  const nudge = $<HTMLElement>("[data-nudge]");
  const backdrop = $<HTMLElement>("[data-backdrop]");
  const nudgeText = $<HTMLElement>("[data-nudge-text]");
  const data = JSON.parse($<HTMLScriptElement>("[data-shell-data]").textContent ?? "{}") as ShellData;

  const state = loadState();
  let historyIndex = state.history.length;
  let draft = "";
  let busy = false;
  let skipTyping = false;
  /** True while the panel sits in the home page's dock instead of floating. */
  let docked = false;

  const save = () => {
    state.transcript = state.transcript.slice(-maxTranscript);
    state.history = state.history.slice(-maxHistory);
    state.conversation = state.conversation.slice(-limits.maxMessages);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Storage full or disabled: the shell still works for this page.
    }
  };

  /* ---------- labels follow the page language ---------- */

  function applyLabels() {
    const t = dictionaries[currentLocale()].assistant;
    root.querySelectorAll<HTMLElement>("[data-label]").forEach((el) => {
      const key = el.dataset.label as keyof typeof t;
      el.textContent = t[key];
    });
    launcher.setAttribute("aria-label", t.launcher);
    root.querySelector("[data-close]")?.setAttribute("aria-label", t.close);
    input.setAttribute("aria-label", t.inputLabel);
    input.placeholder = t.placeholder;
  }

  /* ---------- rendering ---------- */

  function segmentElement(segment: Segment): HTMLElement {
    if (segment.href) {
      const link = document.createElement("a");
      link.href = segment.href;
      if (/^https?:/.test(segment.href) && new URL(segment.href).origin !== location.origin) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      if (segment.tone) link.dataset.tone = segment.tone;
      return link;
    }
    const span = document.createElement("span");
    if (segment.tone) span.dataset.tone = segment.tone;
    return span;
  }

  const scrollToEnd = () => {
    screen.scrollTop = screen.scrollHeight;
  };

  function appendInput(text: string) {
    const item = document.createElement("li");
    item.className = "entry entry-input";
    const prompt = document.createElement("span");
    prompt.className = "prompt";
    prompt.setAttribute("aria-hidden", "true");
    prompt.textContent = dictionaries[currentLocale()].shell.prompt;
    const value = document.createElement("span");
    value.textContent = text;
    item.append(prompt, " ", value);
    log.append(item);
    scrollToEnd();
  }

  /** Render output lines, typing them out unless motion is reduced. */
  async function appendOutput(lines: Line[], item = document.createElement("li"), animate = true) {
    item.className = "entry entry-output";
    item.replaceChildren();
    if (!item.isConnected) log.append(item);
    const targets: { node: Text; text: string }[] = [];
    for (const segments of lines) {
      const row = document.createElement("div");
      row.className = "line";
      for (const segment of segments) {
        const el = segmentElement(segment);
        const node = document.createTextNode(animate ? "" : segment.text);
        el.append(node);
        row.append(el);
        targets.push({ node, text: segment.text });
      }
      item.append(row);
    }
    scrollToEnd();
    if (!animate || reducedMotion()) {
      targets.forEach((target) => (target.node.data = target.text));
      return;
    }
    const total = targets.reduce((sum, target) => sum + target.text.length, 0);
    const perFrame = Math.max(3, Math.ceil(total / 40));
    for (const target of targets) {
      for (let i = 0; i < target.text.length; i += perFrame) {
        if (skipTyping) break;
        target.node.data = target.text.slice(0, i + perFrame);
        scrollToEnd();
        await frame();
      }
      target.node.data = target.text;
    }
    scrollToEnd();
  }

  function announce(text: string) {
    live.textContent = "";
    // A fresh text node on the next frame makes screen readers read it again.
    requestAnimationFrame(() => (live.textContent = text));
  }

  async function output(lines: Line[]) {
    state.transcript.push({ kind: "output", lines });
    save();
    announce(toPlainText(lines));
    await appendOutput(lines);
  }

  function restoreTranscript() {
    log.replaceChildren();
    for (const entry of state.transcript) {
      if (entry.kind === "input") appendInput(entry.text);
      else void appendOutput(entry.lines, undefined, false);
    }
  }

  function greet() {
    if (state.greeted) return;
    state.greeted = true;
    const s = dictionaries[currentLocale()].shell;
    const hour = new Date().getHours();
    const daypart =
      hour >= 5 && hour < 12 ? "morning" : hour < 18 && hour >= 12 ? "afternoon" : hour >= 18 ? "evening" : "night";
    void output([
      [
        {
          text: format(s.greeting, { daypart: s.dayparts[daypart] }),
          tone: "accent",
        },
      ],
      [{ text: s.intro, tone: "muted" }],
    ]);
  }

  /* ---------- effects ---------- */

  function applyEffect(effect: Effect) {
    switch (effect.type) {
      case "clear":
        state.transcript = [];
        log.replaceChildren();
        save();
        break;
      case "navigate":
        void navigate(effect.path);
        break;
      case "locale":
        try {
          localStorage.setItem("preferred-locale", effect.locale);
        } catch {
          // Preference not stored; the switch still happens.
        }
        void navigate(effect.path);
        break;
      case "glow":
        try {
          localStorage.setItem("glow", effect.value);
        } catch {
          // Not persisted; applies to this page.
        }
        if (effect.value === "low") document.documentElement.dataset.glow = "low";
        else delete document.documentElement.dataset.glow;
        break;
    }
  }

  /* ---------- input handling ---------- */

  async function askModel(question: string) {
    const locale = currentLocale();
    const s = dictionaries[locale].shell;
    const item = document.createElement("li");
    item.className = "entry entry-output";
    const thinking = document.createElement("span");
    thinking.className = "thinking";
    thinking.textContent = s.thinking;
    const answer = document.createElement("span");
    answer.className = "answer";
    const text = document.createTextNode("");
    answer.append(text);
    item.append(thinking, answer);
    log.append(item);
    scrollToEnd();
    log.setAttribute("aria-busy", "true");

    state.conversation.push({ role: "user", content: question });
    const outcome = await ask({
      locale,
      messages: state.conversation,
      onText: (chunk) => {
        thinking.remove();
        text.data += chunk;
        scrollToEnd();
      },
    });
    log.removeAttribute("aria-busy");

    let reply = outcome.text.trim();
    if (outcome.ok) {
      state.conversation.push({ role: "assistant", content: reply });
    } else {
      state.conversation.pop();
      reply = [reply, fallbackMessage(locale, outcome.reason)].filter(Boolean).join("\n\n");
    }
    const lines = reply.split("\n").map((row) => (row ? linkify(row) : [{ text: " " }]));
    if (!outcome.ok)
      lines[lines.length - 1] = lines[lines.length - 1].map((segment) => ({
        ...segment,
        tone: "alert" as const,
      }));
    state.transcript.push({ kind: "output", lines });
    save();
    await appendOutput(lines, item, false);
    announce(reply);
  }

  async function submit(raw: string) {
    const text = raw.trim();
    const parsed = parseInput(text, commandArity);
    if (parsed.kind === "empty") return;
    state.history.push(text);
    historyIndex = state.history.length;
    draft = "";
    state.transcript.push({ kind: "input", text });
    save();
    appendInput(text);

    if (parsed.kind === "question") {
      await askModel(parsed.text);
      return;
    }
    const result = runCommand(parsed.name, parsed.args, {
      locale: currentLocale(),
      data,
      history: state.history.slice(0, -1),
      glow: document.documentElement.dataset.glow === "low" ? "low" : "full",
      now: new Date(),
      pathname: location.pathname,
    });
    if (result.effect?.type === "clear") {
      applyEffect(result.effect);
      return;
    }
    await output(result.lines);
    if (result.effect) applyEffect(result.effect);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy) {
      skipTyping = true;
      return;
    }
    const value = input.value;
    input.value = "";
    busy = true;
    skipTyping = false;
    void submit(value).finally(() => {
      busy = false;
      skipTyping = false;
    });
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp" && state.history.length > 0) {
      event.preventDefault();
      if (historyIndex === state.history.length) draft = input.value;
      historyIndex = Math.max(0, historyIndex - 1);
      input.value = state.history[historyIndex];
    } else if (event.key === "ArrowDown" && historyIndex < state.history.length) {
      event.preventDefault();
      historyIndex += 1;
      input.value = historyIndex === state.history.length ? draft : state.history[historyIndex];
    } else if (event.key === "Tab" && input.value.trim() && !event.shiftKey) {
      // Tab completes only when there is something to complete, so keyboard
      // users can still tab out of an empty prompt.
      event.preventDefault();
      const result = complete(input.value, visibleCommandNames, (command) => argumentCandidates(command, data));
      if (result.value !== input.value) input.value = result.value;
      else if (result.options.length > 1) {
        void appendOutput([[{ text: result.options.join("   "), tone: "muted" }]], undefined, false);
      }
    }
  });

  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (docked) input.blur();
      else void close();
    }
  });
  root.querySelector("[data-close]")?.addEventListener("click", () => void close());
  screen.addEventListener("click", (event) => {
    // Clicking the screen focuses the prompt, as in a real terminal, unless
    // the visitor is selecting text or following a link.
    if ((event.target as HTMLElement).closest("a") || window.getSelection()?.toString()) return;
    input.focus({ preventScroll: true });
  });

  /* ---------- motion ---------- */

  const easeOut = "cubic-bezier(0.22, 1, 0.36, 1)";
  const easeIn = "cubic-bezier(0.4, 0, 1, 1)";
  const asSheet = () => window.matchMedia("(max-width: 640px)").matches;
  let panelMotion: Animation | undefined;
  let closing = false;

  /** Panel glides up from the launcher, then its parts settle in one by one. */
  function animateOpen() {
    panelMotion?.cancel();
    if (reducedMotion()) return;
    panelMotion = panel.animate(
      asSheet()
        ? [
            { opacity: 0, transform: "translateY(-14px) scale(0.97)" },
            { opacity: 1, transform: "translateY(0) scale(1)" },
          ]
        : [
            { opacity: 0, transform: "translateY(18px) scale(0.96)" },
            { opacity: 1, transform: "translateY(0) scale(1)" },
          ],
      { duration: asSheet() ? 420 : 480, easing: easeOut },
    );
    panel.querySelectorAll<HTMLElement>(".panel-head, .screen, .prompt-row, .disclaimer").forEach((part, index) => {
      part.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 420, delay: 110 + index * 60, easing: easeOut, fill: "backwards" },
      );
    });
    panel.classList.remove("is-sweeping");
    void panel.offsetWidth; // restart the sweep animation
    panel.classList.add("is-sweeping");
  }

  /** Quicker and simpler on the way out. Resolves when the panel can be hidden. */
  async function animateClose(): Promise<boolean> {
    panelMotion?.cancel();
    if (reducedMotion()) return true;
    const motion = panel.animate(
      asSheet()
        ? [
            { opacity: 1, transform: "translateY(0) scale(1)" },
            { opacity: 0, transform: "translateY(-10px) scale(0.98)" },
          ]
        : [
            { opacity: 1, transform: "translateY(0) scale(1)" },
            { opacity: 0, transform: "translateY(10px) scale(0.98)" },
          ],
      { duration: 220, easing: easeIn, fill: "forwards" },
    );
    panelMotion = motion;
    try {
      await motion.finished;
      return true;
    } catch {
      return false; // cancelled: the terminal was reopened mid-way
    }
  }

  /* ---------- open / close ---------- */

  function open(focus = true, animate = true) {
    hideNudge();
    if (docked) {
      // Always visible here: just bring it into view and hand over the prompt.
      const box = panel.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight) {
        panel.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
      }
      if (focus) input.focus({ preventScroll: true });
      return;
    }
    const wasHidden = panel.hidden;
    panel.hidden = false;
    root.classList.add("is-open");
    launcher.setAttribute("aria-expanded", "true");
    state.open = true;
    save();
    greet();
    scrollToEnd();
    syncModal();
    scheduleFit();
    if (animate && (wasHidden || closing)) animateOpen();
    closing = false;
    if (focus) input.focus({ preventScroll: true });
  }

  async function close() {
    if (docked || !state.open) return;
    const hadFocus = panel.contains(document.activeElement);
    root.classList.remove("is-open");
    launcher.setAttribute("aria-expanded", "false");
    state.open = false;
    save();
    syncModal();
    if (hadFocus) launcher.focus({ preventScroll: true });
    closing = true;
    const finished = await animateClose();
    closing = false;
    if (finished && !state.open) {
      panel.hidden = true;
      panelMotion?.cancel();
      panel.classList.remove("is-sweeping");
    }
  }

  /* ---------- keeping the sheet above the phone keyboard ---------- */

  // On phones the terminal is a dialog near the top of the screen. Browsers
  // shrink only the visual viewport for the keyboard (and may scroll it), so
  // while the keyboard is up the dialog follows the visible area and fits in it.
  const visual = window.visualViewport;
  let fitFrame = 0;
  function fitToKeyboard() {
    fitFrame = 0;
    const active = visual && !docked && !panel.hidden && asSheet();
    const hidden = active ? hiddenBottom(window.innerHeight, visual) : 0;
    if (!active || hidden < keyboardThreshold) {
      panel.style.removeProperty("--visible-top");
      panel.style.removeProperty("--visible-height");
      panel.classList.remove("has-keyboard");
      return;
    }
    panel.style.setProperty("--visible-top", `${Math.round(visual.offsetTop)}px`);
    panel.style.setProperty("--visible-height", `${Math.round(visual.height)}px`);
    panel.classList.add("has-keyboard");
    scrollToEnd();
  }
  const scheduleFit = () => (fitFrame ||= requestAnimationFrame(fitToKeyboard));
  visual?.addEventListener("resize", scheduleFit);
  visual?.addEventListener("scroll", scheduleFit);
  input.addEventListener("focus", scheduleFit);
  input.addEventListener("blur", scheduleFit);

  /** On phones the open terminal is modal: the page behind is inert and still. */
  const sheetQuery = window.matchMedia("(max-width: 640px)");
  function syncModal() {
    const modal = !docked && state.open && sheetQuery.matches;
    if (docked) panel.removeAttribute("aria-modal");
    else panel.setAttribute("aria-modal", String(modal));
    document.documentElement.classList.toggle("assistant-modal", modal);
    for (const element of document.body.children) {
      if (element !== root && element instanceof HTMLElement) element.inert = modal;
    }
  }
  sheetQuery.addEventListener("change", () => {
    syncModal();
    scheduleFit();
  });
  backdrop.addEventListener("click", () => void close());

  /* ---------- docking on the home page ---------- */

  const dockSlot = () => document.querySelector<HTMLElement>("[data-assistant-dock]");

  /** Resolves once the boot overlay, if any, is gone, so the entrance is not wasted behind it. */
  function bootDone() {
    return new Promise<void>((resolve) => {
      const html = document.documentElement;
      if (!html.classList.contains("booting")) return resolve();
      const observer = new MutationObserver(() => {
        if (html.classList.contains("booting")) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(html, { attributes: true, attributeFilter: ["class"] });
    });
  }

  /** Move the panel into the dock; with `entrance`, play the opening once it resolves. */
  function dock(slot: HTMLElement, entrance?: Promise<unknown>) {
    hideNudge();
    docked = true;
    slot.append(panel);
    panel.hidden = false;
    panel.classList.add("is-docked");
    panel.setAttribute("role", "region");
    panel.removeAttribute("aria-modal");
    root.classList.add("is-docked");
    root.classList.remove("is-open");
    launcher.setAttribute("aria-expanded", "false");
    // Leaving the home page puts it back in the corner, closed.
    state.open = false;
    save();
    syncModal();
    scrollToEnd();
    if (!entrance || reducedMotion()) {
      greet();
      return;
    }
    panel.style.opacity = "0";
    void entrance.then(() => {
      if (!docked) return; // left the home page again in the meantime
      panel.style.removeProperty("opacity");
      animateOpen();
      greet();
    });
  }

  function undock(stayOpen: boolean) {
    docked = false;
    panelMotion?.cancel();
    panel.style.removeProperty("opacity");
    root.append(panel);
    panel.classList.remove("is-docked");
    panel.setAttribute("role", "dialog");
    root.classList.remove("is-docked");
    state.open = stayOpen;
    save();
    panel.hidden = !stayOpen;
    root.classList.toggle("is-open", stayOpen);
    launcher.setAttribute("aria-expanded", String(stayOpen));
    syncModal();
  }

  let nudgeTimer: number | undefined;
  function hideNudge() {
    window.clearTimeout(nudgeTimer);
    nudge.classList.remove("is-visible");
    root.classList.remove("is-arriving");
  }
  /** The launcher pulses once and J.A.R.V.I.S. says he is still around. */
  function arrive() {
    if (docked || state.open) return;
    hideNudge();
    void root.offsetWidth; // restart the pulse
    root.classList.add("is-arriving");
    nudgeText.textContent = dictionaries[currentLocale()].assistant.standby;
    nudge.classList.add("is-visible");
    nudgeTimer = window.setTimeout(() => {
      nudge.classList.remove("is-visible");
      root.classList.remove("is-arriving");
      // Clear the text once it has faded so the status is not read again.
      nudgeTimer = window.setTimeout(() => (nudgeText.textContent = ""), 600);
    }, nudgeMs);
  }
  nudge.addEventListener("click", () => open());

  let refocus = false;
  let cameFromDock = false;
  let transitionDone: Promise<unknown> = Promise.resolve();
  document.addEventListener("astro:before-swap", (event: TransitionBeforeSwapEvent) => {
    // The old page is already captured for the transition at this point, and
    // the panel must leave it now or it would be thrown away with it.
    refocus = document.activeElement === input;
    cameFromDock = docked;
    transitionDone = event.viewTransition.finished.then(
      () => undefined,
      () => undefined,
    );
    if (!docked) return;
    // A navigation started from the terminal itself (goto, a link in its
    // output) keeps it open; any other one sends it to the corner.
    const fromTerminal = panel.contains(document.activeElement);
    undock(fromTerminal);
    if (fromTerminal) return;
    const willDock = event.newDocument.querySelector("[data-assistant-dock]") !== null;
    if (!willDock) void event.viewTransition.finished.finally(arrive);
  });
  document.addEventListener("astro:after-swap", () => {
    applyLabels();
    const slot = dockSlot();
    if (slot && cameFromDock) {
      // Home to home (the other language): the terminal just stays put.
      dock(slot);
    } else if (slot) {
      // Arriving on the home page: no morph from the corner. Without a shared
      // name the launcher (or floating terminal) sinks and fades on its own,
      // then the docked terminal opens as it does on a fresh load.
      panel.classList.add("is-entering");
      void transitionDone.then(() => panel.classList.remove("is-entering"));
      dock(slot, transitionDone);
    }
    // The new page's elements are not inert yet.
    syncModal();
    if (refocus && !panel.hidden) input.focus({ preventScroll: true });
    refocus = false;
  });

  applyLabels();
  restoreTranscript();
  const slot = dockSlot();
  if (slot) dock(slot, bootDone());
  else if (state.open) open(false, false);

  return {
    open: () => open(),
    close: () => void close(),
    toggle: () => (docked || !state.open ? open() : void close()),
    get isOpen() {
      return docked || state.open;
    },
  };
}
