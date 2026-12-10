/**
 * J.A.R.V.I.S.'s drawer, on screens wider than a phone: asking him slides his
 * terminal up from the "Ask" bar that was used. Pulled by its title bar, the
 * terminal comes off and becomes a window of its own, handed to the window
 * manager mid-drag. It is the same element either way, so there is only ever
 * one terminal: while it is a window, asking him brings the window forward
 * (see `askJarvis` in main.ts), and once that window is closed the next
 * question opens the drawer again.
 */
import { reducedMotion } from "./settings";
import type { WindowManager } from "./wm";

const easeOut = "cubic-bezier(0.22, 1, 0.36, 1)";
const easeIn = "cubic-bezier(0.4, 0, 1, 1)";
/** How far the title bar must be pulled before the terminal comes off. */
const detachDistance = 6;
const size = { width: 560, height: 440 };
const margin = 16;
const gap = 10;

export interface Drawer {
  readonly isOpen: boolean;
  /** Slide up from `anchor` (an "Ask" bar), or down if there is more room below it. */
  open(anchor: HTMLElement): void;
  close(options?: { animate?: boolean; restoreFocus?: boolean }): void;
}

export function createDrawer(wm: WindowManager, onOpen: () => void): Drawer | null {
  const el = document.querySelector<HTMLElement>('section[data-window="jarvis"]');
  const bar = el?.querySelector<HTMLElement>("[data-win-bar]");
  const topbar = document.querySelector<HTMLElement>(".topbar");
  if (!el || !bar) return null;
  const hint = document.body.dataset.detach ?? "";

  let isOpen = false;
  let anchor: HTMLElement | null = null;
  /** Which way it slides: up from a bar low on the screen, down from one high up. */
  let downward = false;

  const frames = () => [
    { clipPath: downward ? "inset(0 0 100% 0 round 14px)" : "inset(100% 0 0 0 round 14px)", opacity: 0.4 },
    { clipPath: "inset(0 0 0 0 round 14px)", opacity: 1 },
  ];

  function place(from: HTMLElement) {
    const box = from.getBoundingClientRect();
    const top = (topbar?.getBoundingClientRect().bottom ?? 0) + margin;
    const above = box.top - gap - top;
    const below = window.innerHeight - margin - (box.bottom + gap);
    downward = above < 280 && below > above;
    const width = Math.min(size.width, window.innerWidth - margin * 2);
    const height = Math.min(size.height, downward ? below : above);
    const left = Math.min(Math.max(box.left + box.width / 2 - width / 2, margin), window.innerWidth - width - margin);
    Object.assign(el!.style, {
      left: `${Math.round(left)}px`,
      top: `${Math.round(downward ? box.bottom + gap : box.top - gap - height)}px`,
      width: `${Math.round(width)}px`,
      height: `${Math.round(height)}px`,
      zIndex: "9000",
    });
  }

  function setExpanded(on: boolean) {
    document.querySelectorAll("[data-ask]").forEach((button) => button.setAttribute("aria-expanded", String(on)));
  }

  function open(from: HTMLElement) {
    el!.getAnimations().forEach((animation) => animation.cancel());
    el!.style.removeProperty("pointer-events");
    anchor = from;
    isOpen = true;
    el!.hidden = false;
    el!.classList.add("is-drawer", "is-active");
    el!.classList.remove("is-maximized");
    bar!.dataset.hint = hint;
    bar!.title = hint;
    place(from);
    setExpanded(true);
    if (!reducedMotion()) el!.animate(frames(), { duration: 420, easing: easeOut });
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
      el!.removeAttribute("style");
      bar!.removeAttribute("title");
    };
    if (!animate || reducedMotion()) done();
    else
      el!.animate(frames().reverse(), { duration: 220, easing: easeIn, fill: "forwards" }).finished.then(done, () => {
        // Cancelled: opened again, or pulled off as a window.
      });
    if (hadFocus || restoreFocus) anchor?.focus({ preventScroll: true });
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
    const box = el!.getBoundingClientRect();
    stopListening();
    el!.classList.remove("is-drawer");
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
