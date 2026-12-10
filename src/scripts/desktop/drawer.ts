/**
 * J.A.R.V.I.S.'s drawer, on screens wider than a phone: the "Ask" bar that
 * was used turns into his terminal. It stretches sideways to the terminal's
 * width, then grows upwards into it (downwards from a bar high on the
 * screen), so the bar ends up as the terminal's prompt line; closing it runs
 * the other way back into the bar. Pulled by its title bar, the terminal
 * comes off and becomes a window of its own, handed to the window manager
 * mid-drag, and the bar is back as it was. It is the same element either way,
 * so there is only ever one terminal: while it is a window, asking him brings
 * the window forward (see `askJarvis` in main.ts), and once that window is
 * closed the next question opens the drawer again.
 */
import { reducedMotion } from "./settings";
import type { WindowManager } from "./wm";

const easeOut = "cubic-bezier(0.22, 1, 0.36, 1)";
const easeInOut = "cubic-bezier(0.65, 0, 0.35, 1)";
/** How far the title bar must be pulled before the terminal comes off. */
const detachDistance = 6;
const size = { width: 560, height: 440 };
const margin = 16;
const radius = 14;
/** When the stretch sideways ends and the growth begins, as a share of the motion. */
const turn = 0.4;

export interface Drawer {
  readonly isOpen: boolean;
  /** Grow out of `anchor` (an "Ask" bar): upwards, or downwards if there is more room below it. */
  open(anchor: HTMLElement): void;
  close(options?: { animate?: boolean; restoreFocus?: boolean }): void;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function createDrawer(wm: WindowManager, onOpen: () => void): Drawer | null {
  const el = document.querySelector<HTMLElement>('section[data-window="jarvis"]');
  const bar = el?.querySelector<HTMLElement>("[data-win-bar]");
  const topbar = document.querySelector<HTMLElement>(".topbar");
  const root = document.documentElement;
  if (!el || !bar) return null;
  const hint = document.body.dataset.detach ?? "";

  let isOpen = false;
  let anchor: HTMLElement | null = null;

  /** Where the drawer goes: as wide as it can be, its bottom on the bar's (or its top, growing down). */
  function place(from: HTMLElement) {
    const box = from.getBoundingClientRect();
    const top = (topbar?.getBoundingClientRect().bottom ?? 0) + margin;
    const above = box.bottom - top;
    const below = window.innerHeight - margin - box.top;
    const downward = above < 320 && below > above;
    const width = Math.min(size.width, window.innerWidth - margin * 2);
    const height = Math.min(size.height, downward ? below : above);
    const left = Math.min(Math.max(box.left + box.width / 2 - width / 2, margin), window.innerWidth - width - margin);
    Object.assign(el!.style, {
      left: `${Math.round(left)}px`,
      top: `${Math.round(downward ? box.top : box.bottom - height)}px`,
      width: `${Math.round(width)}px`,
      height: `${Math.round(height)}px`,
      zIndex: "9000",
    });
  }

  /**
   * The three shapes of the change, bar to terminal: the bar itself, the bar
   * stretched to the terminal's width, and the terminal.
   */
  function shapes(from: HTMLElement) {
    const pill = from.getBoundingClientRect();
    const panel = el!.getBoundingClientRect();
    const wide: Box = { left: panel.left, right: panel.right, top: pill.top, bottom: pill.bottom };
    return { pill, wide, panel, round: pill.height / 2 };
  }
  /** A shape as the terminal's clip, inside its own box. */
  const clip = (shape: Box, panel: Box, corner: number) => {
    const inset = (value: number) => `${Math.max(0, Math.round(value))}px`;
    return `inset(${inset(shape.top - panel.top)} ${inset(panel.right - shape.right)} ${inset(panel.bottom - shape.bottom)} ${inset(shape.left - panel.left)} round ${corner}px)`;
  };
  /** A shape as the bar's double, on the screen. */
  const onScreen = (shape: Box, corner: number) => ({
    left: `${shape.left}px`,
    top: `${shape.top}px`,
    width: `${shape.right - shape.left}px`,
    height: `${shape.bottom - shape.top}px`,
    borderRadius: `${corner}px`,
  });

  /**
   * The bar's double: its colours over the changing shape, fading as the
   * terminal grows, so the bar is seen to become the terminal.
   */
  let ghost: HTMLElement | null = null;
  function clearGhost() {
    ghost?.getAnimations().forEach((animation) => animation.cancel());
    ghost?.remove();
    ghost = null;
  }

  /** Run the change from the bar to the terminal (or back): returns when it is done. */
  function change(from: HTMLElement, opening: boolean, duration: number): Promise<void> {
    const { pill, wide, panel, round } = shapes(from);
    const terminal = [
      { clipPath: clip(pill, panel, round), easing: easeInOut },
      { clipPath: clip(wide, panel, round), easing: easeOut, offset: turn },
      { clipPath: clip(panel, panel, radius) },
    ];
    const double = [
      { ...onScreen(pill, round), opacity: 1, easing: easeInOut },
      { ...onScreen(wide, round), opacity: 1, easing: easeOut, offset: turn },
      { ...onScreen(panel, radius), opacity: 0 },
    ];
    clearGhost();
    ghost = document.createElement("div");
    ghost.className = "ask-ghost";
    ghost.setAttribute("aria-hidden", "true");
    document.body.append(ghost);
    const options: KeyframeAnimationOptions = { duration, direction: opening ? "normal" : "reverse", fill: "forwards" };
    el!.animate(terminal, options);
    return ghost.animate(double, options).finished.then(() => clearGhost());
  }

  /** The bar is the terminal while it is open, so it steps out of sight underneath. */
  function away(from: HTMLElement) {
    from.classList.add("is-away");
  }
  function back(from: HTMLElement | null, fade: boolean) {
    if (!from?.classList.contains("is-away")) return;
    from.classList.remove("is-away");
    if (fade && !reducedMotion()) from.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: easeOut });
  }

  function setExpanded(on: boolean) {
    document.querySelectorAll("[data-ask]").forEach((button) => button.setAttribute("aria-expanded", String(on)));
  }

  function open(from: HTMLElement) {
    el!.getAnimations().forEach((animation) => animation.cancel());
    el!.style.removeProperty("pointer-events");
    clearGhost();
    if (anchor !== from) back(anchor, false);
    anchor = from;
    isOpen = true;
    el!.hidden = false;
    el!.classList.add("is-drawer", "is-active");
    el!.classList.remove("is-maximized");
    root.classList.add("jarvis-drawer");
    bar!.dataset.hint = hint;
    bar!.title = hint;
    place(from);
    setExpanded(true);
    if (!reducedMotion())
      void change(from, true, 560).then(
        () => {
          // Done growing: no clip left behind to get in the way.
          if (isOpen) el!.getAnimations().forEach((animation) => animation.cancel());
        },
        () => {},
      );
    away(from);
    document.addEventListener("pointerdown", outside, true);
    onOpen();
  }

  function stopListening() {
    isOpen = false;
    setExpanded(false);
    document.removeEventListener("pointerdown", outside, true);
  }

  function close({ animate = true, restoreFocus = false } = {}) {
    if (!isOpen) return;
    stopListening();
    const hadFocus = el!.contains(document.activeElement);
    const done = () => {
      if (isOpen || !el!.classList.contains("is-drawer")) return;
      el!.getAnimations().forEach((animation) => animation.cancel());
      el!.hidden = true;
      el!.classList.remove("is-drawer", "is-active");
      root.classList.remove("jarvis-drawer");
      el!.removeAttribute("style");
      bar!.removeAttribute("title");
    };
    const from = anchor;
    const finish = () => {
      done();
      back(from, false);
      clearGhost();
      if (hadFocus || restoreFocus) from?.focus({ preventScroll: true });
    };
    if (!animate || reducedMotion() || !from) return finish();
    // The other way: down to a bar as wide as the terminal, then in to the bar.
    change(from, false, 420).then(finish, () => {
      // Cancelled: opened again before it was back.
    });
  }

  /** A press anywhere else closes it; the "Ask" bars toggle it themselves. */
  function outside(event: PointerEvent) {
    const target = event.target as Element;
    if (!el!.contains(target) && !target.closest("[data-ask]")) close();
  }

  // The screen changed size: follow the bar it came from.
  window.addEventListener("resize", () => {
    if (isOpen && anchor) place(anchor);
  });

  el.querySelector(".win-controls")?.addEventListener("click", (event) => {
    if (isOpen && (event.target as Element).closest('[data-win-action="close"]')) close({ restoreFocus: true });
  });

  /** Pulled past a few pixels, the terminal becomes a window and goes on following the pointer. */
  bar.addEventListener("pointerdown", (event) => {
    if (!isOpen || event.button !== 0 || (event.target as Element).closest(".win-controls")) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    bar.setPointerCapture(event.pointerId);
    const move = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < detachDistance) return;
      stop();
      detach(ev, ev.clientX - startX, ev.clientY - startY);
    };
    const stop = () => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", stop);
      bar.removeEventListener("pointercancel", stop);
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", stop);
    bar.addEventListener("pointercancel", stop);
  });

  function detach(event: PointerEvent, dx: number, dy: number) {
    el!.getAnimations().forEach((animation) => animation.cancel());
    clearGhost();
    // Now a window of its own: the bar comes back, and asks as before.
    back(anchor, true);
    const box = el!.getBoundingClientRect();
    stopListening();
    el!.classList.remove("is-drawer");
    root.classList.remove("jarvis-drawer");
    bar!.removeAttribute("title");
    el!.style.removeProperty("z-index");
    wm.open("jarvis", {
      push: false,
      animate: false,
      focus: false,
      state: {
        id: "jarvis",
        rect: { x: box.left + dx, y: box.top + dy, width: box.width, height: box.height },
        maximized: false,
        minimized: false,
        z: 0,
      },
    });
    wm.drag("jarvis", event);
  }

  return {
    get isOpen() {
      return isOpen;
    },
    open,
    close,
  };
}
