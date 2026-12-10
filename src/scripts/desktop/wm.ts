/**
 * The desktop's window manager: opens windows from their templates, moves,
 * resizes, minimizes and maximizes them, keeps the dock and the top bar in
 * step, and makes the address bar follow the window in front, so every
 * window that is also a page has a real URL and the back button works.
 *
 * On phones (see `phoneQuery`) the same windows are full-screen apps: CSS
 * places them, and dragging and resizing are off.
 */
import { localizePath, stripLocale } from "../../i18n/paths";
import { isLocale, type Locale } from "../../i18n/config";
import { projectOf, specFor, windowForPath, type WindowId } from "../../lib/desktop/apps";
import {
  cascade,
  constrain,
  fitSize,
  inside,
  maximized as maximizedRect,
  resize,
  type Edge,
  type Rect,
  type WorkArea,
} from "../../lib/desktop/geometry";
import { reducedMotion } from "./settings";

interface Win {
  id: WindowId;
  el: HTMLElement;
  rect: Rect;
  /** The rectangle to go back to after maximizing or snapping. */
  restore?: Rect;
  maximized: boolean;
  minimized: boolean;
  z: number;
}

interface SavedWindow {
  id: WindowId;
  rect: Rect;
  restore?: Rect;
  maximized: boolean;
  minimized: boolean;
  z: number;
}

interface HistoryState {
  desktop: true;
  /** Route windows open at this point in history, back to front. */
  open: WindowId[];
}

export interface OpenOptions {
  /** Where the window grows from (an icon, a dock item, a link). */
  from?: Element | null;
  /** Bring it to the front and give it keyboard focus. */
  focus?: boolean;
  /** Add a history entry (false when restoring or following history). */
  push?: boolean;
  animate?: boolean;
  state?: SavedWindow;
}

type Listener = (id: WindowId) => void;

const storageKey = "desktop:v1";
const easeOut = "cubic-bezier(0.22, 1, 0.36, 1)";
const easeIn = "cubic-bezier(0.4, 0, 1, 1)";

/** Phones, upright or sideways. Keep in step with the phone media queries in the CSS. */
export const phoneQuery = window.matchMedia("(max-width: 760px), (max-height: 500px) and (pointer: coarse)");

/**
 * On phones J.A.R.V.I.S. is not a full-screen app but a dialog over whatever
 * is open, so he never hides the home screen.
 */
export const isPhoneDialog = (id: WindowId) => id === "jarvis" && phoneQuery.matches;

export function createWindowManager() {
  const layer = document.querySelector<HTMLElement>("[data-windows]")!;
  const topbar = document.querySelector<HTMLElement>(".topbar")!;
  const dock = document.querySelector<HTMLElement>(".dock");
  const activeTitle = document.querySelector<HTMLElement>("[data-active-title]");
  const body = document.body;
  const locale: Locale = isLocale(document.documentElement.lang) ? document.documentElement.lang : "en";
  const homeHref = localizePath("/", locale);
  const siteName = body.dataset.siteName ?? "";
  const homeTitle = body.dataset.homeTitle ?? document.title;
  const desktopLabel = activeTitle?.dataset.desktop ?? "";

  const wins = new Map<WindowId, Win>();
  const listeners = { open: new Set<Listener>(), close: new Set<Listener>() };
  /** Told after anything changes which windows are open, minimized or in front. */
  const changeListeners = new Set<() => void>();
  let zTop = 10;
  let active: Win | null = null;
  let saveTimer = 0;
  /** Elements that opened each window, to hand focus back on close. */
  const openers = new Map<WindowId, HTMLElement>();

  /* ---------- geometry ---------- */

  function workArea(): WorkArea {
    const top = topbar.getBoundingClientRect().bottom;
    const dockBox = dock?.getBoundingClientRect();
    const bottom = dockBox && dockBox.height > 0 ? dockBox.top - 10 : window.innerHeight;
    return { top, bottom, width: window.innerWidth };
  }

  function applyRect(win: Win) {
    const { x, y, width, height } = win.rect;
    Object.assign(win.el.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
  }

  function defaultRect(id: WindowId): Rect {
    const area = workArea();
    const spec = specFor(id);
    if (id === "jarvis") {
      // To the right of centre, clear of the desktop icons.
      const size = fitSize(spec.size, area);
      return inside(
        {
          x: area.width - size.width - 150,
          y: area.top + (area.bottom - area.top - size.height) / 2 + 10,
          ...size,
        },
        area,
      );
    }
    const visible = [...wins.values()].filter((win) => !win.minimized).length;
    return cascade(spec.size, area, visible);
  }

  /* ---------- elements ---------- */

  const selector = (id: WindowId) => `[data-window="${CSS.escape(id)}"]`;

  /** The window's element: already in the page, or cloned from its template. */
  function elementFor(id: WindowId): HTMLElement | null {
    const existing = layer.querySelector<HTMLElement>(`section${selector(id)}`);
    if (existing) return existing;
    const template = layer.querySelector<HTMLTemplateElement>(`template[data-window-template="${CSS.escape(id)}"]`);
    const el = template?.content.firstElementChild?.cloneNode(true);
    if (!(el instanceof HTMLElement)) return null;
    layer.append(el);
    return el;
  }

  const exists = (id: WindowId) =>
    wins.has(id) || layer.querySelector(`${selector(id)}, template[data-window-template="${CSS.escape(id)}"]`) !== null;

  /* ---------- motion ---------- */

  function zoomFrom(win: Win, source: DOMRect | null, reverse = false) {
    const box = win.el.getBoundingClientRect();
    let from = "translateY(10px) scale(0.96)";
    if (source && source.width > 0) {
      const scale = Math.max(0.05, source.width / box.width);
      const dx = source.left + source.width / 2 - (box.left + box.width / 2);
      const dy = source.top + source.height / 2 - (box.top + box.height / 2);
      from = `translate(${dx}px, ${dy}px) scale(${scale})`;
    }
    const frames = [
      { transform: from, opacity: 0 },
      { transform: "none", opacity: 1 },
    ];
    return win.el.animate(reverse ? frames.reverse() : frames, {
      duration: reverse ? 260 : source ? 420 : 260,
      easing: reverse ? easeIn : easeOut,
      fill: reverse ? "forwards" : "none",
    });
  }

  const dockItem = (id: WindowId) => dock?.querySelector<HTMLElement>(`[data-open="${CSS.escape(id)}"]`) ?? null;

  /* ---------- focus, title, address bar ---------- */

  const isRoute = (win: Win) => win.el.dataset.route !== undefined;
  const byZ = () => [...wins.values()].sort((a, b) => a.z - b.z);
  const frontmost = () =>
    byZ()
      .filter((win) => !win.minimized)
      .at(-1) ?? null;
  const frontRoute = () =>
    byZ()
      .filter((win) => !win.minimized && isRoute(win))
      .at(-1) ?? null;

  function setActive(win: Win | null) {
    active = win;
    for (const each of wins.values()) each.el.classList.toggle("is-active", each === win);
    if (activeTitle) activeTitle.textContent = win?.el.dataset.title ?? desktopLabel;
    document.documentElement.classList.toggle(
      "has-app",
      [...wins.values()].some((each) => !each.minimized && !isPhoneDialog(each.id)),
    );
    changeListeners.forEach((listener) => listener());
  }
  // Turning the phone (or resizing past the breakpoint) changes what counts as an app.
  phoneQuery.addEventListener("change", () => setActive(active));

  function raise(win: Win) {
    win.z = ++zTop;
    win.el.style.zIndex = String(win.z);
    setActive(win);
  }

  const historyState = (): HistoryState => ({
    desktop: true,
    open: byZ()
      .filter((win) => isRoute(win) && !win.minimized)
      .map((win) => win.id),
  });

  const samePath = (a: string, b: string) => a.replace(/\/$/, "") === b.replace(/\/$/, "");

  /** The address bar shows the frontmost window that is a page, or the desktop. */
  function syncAddress(push: boolean) {
    const front = frontRoute();
    const href = front?.el.dataset.route ?? homeHref;
    document.title = front ? `${front.el.dataset.title} · ${siteName}` : homeTitle;
    if (samePath(location.pathname, href)) {
      history.replaceState(historyState(), "", location.href);
      return;
    }
    history[push ? "pushState" : "replaceState"](historyState(), "", href);
    // The language links keep pointing at the same page in the other language.
    document.querySelectorAll<HTMLAnchorElement>("a[data-set-locale]").forEach((link) => {
      const target = link.dataset.setLocale;
      if (isLocale(target)) link.href = localizePath(stripLocale(href), target);
    });
  }

  /* ---------- dock ---------- */

  function syncDock() {
    if (!dock) return;
    const fileTemplate = dock.querySelector<HTMLTemplateElement>("template[data-dock-file-template]");
    const separator = dock.querySelector<HTMLElement>("[data-dock-files]");
    const files = [...wins.values()].filter((win) => projectOf(win.id));
    // Add a dock item for each open project file, drop the closed ones.
    dock.querySelectorAll<HTMLElement>(".dock-file").forEach((item) => {
      const id = item.querySelector<HTMLElement>("[data-open]")?.dataset.open as WindowId | undefined;
      if (!id || !wins.has(id)) item.remove();
    });
    let anchor: Element | null = separator;
    for (const win of files) {
      let item = dock.querySelector<HTMLElement>(`.dock-file ${selector(win.id).replace("data-window", "data-open")}`);
      if (!item && fileTemplate && anchor) {
        const li = fileTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
        item = li.querySelector<HTMLElement>("[data-open]")!;
        item.dataset.open = win.id;
        item.setAttribute("aria-label", win.el.dataset.title ?? win.id);
        li.querySelector(".dock-tip")!.textContent = win.el.dataset.title ?? "";
        anchor.after(li);
      }
      anchor = item?.closest("li") ?? anchor;
    }
    if (separator) separator.hidden = files.length === 0;
    dock.querySelectorAll<HTMLElement>("[data-open]").forEach((item) => {
      const win = wins.get(item.dataset.open as WindowId);
      if (!win) delete item.dataset.state;
      else item.dataset.state = win.minimized ? "minimized" : win === active ? "active" : "open";
    });
  }

  /* ---------- persistence ---------- */

  function save() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const windows: SavedWindow[] = byZ().map(({ id, rect, restore, maximized, minimized, z }) => ({
        id,
        rect,
        restore,
        maximized,
        minimized,
        z,
      }));
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ windows }));
      } catch {
        // Storage unavailable: the layout lasts for this page only.
      }
    }, 120);
  }

  function load(): SavedWindow[] | null {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as { windows?: SavedWindow[] } | null;
      return Array.isArray(saved?.windows) ? saved.windows : null;
    } catch {
      return null;
    }
  }

  /* ---------- open, close, minimize, maximize ---------- */

  function open(id: WindowId, options: OpenOptions = {}): boolean {
    const { from, focus = true, push = true, animate = true, state } = options;
    const source = from?.getBoundingClientRect() ?? null;
    const existing = wins.get(id);
    if (existing) {
      if (existing.minimized) unminimize(existing, animate);
      raise(existing);
      if (focus) existing.el.focus({ preventScroll: true });
      syncAddress(push);
      syncDock();
      save();
      return true;
    }
    const el = elementFor(id);
    if (!el) return false;
    const area = workArea();
    const win: Win = {
      id,
      el,
      rect: state ? constrain({ ...state.rect, ...fitSize(state.rect, area) }, area) : defaultRect(id),
      restore: state?.restore,
      maximized: false,
      minimized: false,
      z: 0,
    };
    wins.set(id, win);
    if (from instanceof HTMLElement) openers.set(id, from);
    el.hidden = false;
    wire(win);
    applyRect(win);
    if (state?.maximized) setMaximized(win, true, false);
    raise(win);
    if (state?.minimized) {
      win.minimized = true;
      el.hidden = true;
      setActive(frontmost());
    } else if (animate && !reducedMotion()) zoomFrom(win, source);
    if (focus && !win.minimized) el.focus({ preventScroll: true });
    syncAddress(push);
    syncDock();
    save();
    listeners.open.forEach((listener) => listener(id));
    return true;
  }

  function close(id: WindowId, { sync = true }: { sync?: boolean } = {}) {
    const win = wins.get(id);
    if (!win) return;
    wins.delete(id);
    const hadFocus = win.el.contains(document.activeElement);
    const finish = () => {
      if (win.el.dataset.persistent !== undefined) {
        win.el.hidden = true;
        win.el.classList.remove("is-active", "is-maximized");
      } else win.el.remove();
    };
    if (reducedMotion() || win.minimized) finish();
    else {
      win.el.style.pointerEvents = "none";
      win.el
        .animate(
          [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "scale(0.97)" },
          ],
          { duration: 170, easing: easeIn, fill: "forwards" },
        )
        .finished.then(() => {
          win.el.style.removeProperty("pointer-events");
          win.el.getAnimations().forEach((animation) => animation.cancel());
          finish();
        }, finish);
    }
    const next = frontmost();
    setActive(next);
    if (hadFocus)
      (next?.el ?? openers.get(id) ?? document.querySelector<HTMLElement>("#main"))?.focus({ preventScroll: true });
    openers.delete(id);
    if (sync) syncAddress(false);
    syncDock();
    save();
    listeners.close.forEach((listener) => listener(id));
  }

  function minimize(id: WindowId) {
    const win = wins.get(id);
    if (!win || win.minimized) return;
    win.minimized = true;
    const target = dockItem(id)?.getBoundingClientRect() ?? null;
    const done = () => {
      if (win.minimized) win.el.hidden = true;
      win.el.getAnimations().forEach((animation) => animation.cancel());
    };
    if (reducedMotion()) done();
    else zoomFrom(win, target, true).finished.then(done, done);
    const next = frontmost();
    setActive(next);
    if (win.el.contains(document.activeElement)) (next?.el ?? dockItem(id))?.focus({ preventScroll: true });
    syncAddress(false);
    syncDock();
    save();
  }

  function unminimize(win: Win, animate = true) {
    win.minimized = false;
    win.el.getAnimations().forEach((animation) => animation.cancel());
    win.el.hidden = false;
    if (animate && !reducedMotion()) zoomFrom(win, dockItem(win.id)?.getBoundingClientRect() ?? null);
  }

  function setMaximized(win: Win, on: boolean, animate = true) {
    if (win.maximized === on) return;
    if (on) {
      win.restore = win.rect;
      win.rect = maximizedRect(workArea());
    } else {
      win.rect = win.restore ?? defaultRect(win.id);
    }
    win.maximized = on;
    win.el.classList.toggle("is-maximized", on);
    const button = win.el.querySelector<HTMLElement>('[data-win-action="maximize"]');
    const label = on ? button?.dataset.labelRestore : button?.dataset.labelMaximize;
    if (button && label) button.setAttribute("aria-label", label);
    if (animate && !reducedMotion()) {
      win.el.classList.add("is-transitioning");
      window.setTimeout(() => win.el.classList.remove("is-transitioning"), 280);
    }
    applyRect(win);
    save();
  }

  /* ---------- dragging, snapping and resizing ---------- */

  const snapPreview = document.createElement("div");
  snapPreview.className = "snap-preview";
  snapPreview.hidden = true;
  layer.append(snapPreview);

  type Snap = "max" | "left" | "right" | null;
  function snapAt(x: number, y: number, area: WorkArea): Snap {
    if (y <= area.top + 4) return "max";
    if (x <= 4) return "left";
    if (x >= area.width - 5) return "right";
    return null;
  }
  function snapRect(snap: Exclude<Snap, null>, area: WorkArea): Rect {
    const full = maximizedRect(area);
    if (snap === "max") return full;
    const half = Math.round(full.width / 2);
    return { ...full, x: snap === "left" ? 0 : full.width - half, width: half };
  }

  function wire(win: Win) {
    if (win.el.dataset.wired) return;
    win.el.dataset.wired = "";
    const bar = win.el.querySelector<HTMLElement>("[data-win-bar]");
    const min = specFor(win.id).minSize;

    win.el.addEventListener("pointerdown", () => {
      if (active !== win) {
        raise(win);
        syncAddress(false);
        syncDock();
        save();
      }
    });
    win.el.addEventListener("focusin", () => {
      if (active !== win && wins.has(win.id)) {
        raise(win);
        syncAddress(false);
        syncDock();
      }
    });

    win.el.querySelector<HTMLElement>(".win-controls")?.addEventListener("click", (event) => {
      const action = (event.target as Element).closest<HTMLElement>("[data-win-action]")?.dataset.winAction;
      if (action === "close") close(win.id);
      else if (action === "minimize") minimize(win.id);
      else if (action === "maximize") setMaximized(win, !win.maximized);
    });

    bar?.addEventListener("dblclick", (event) => {
      if (phoneQuery.matches || (event.target as Element).closest(".win-controls")) return;
      setMaximized(win, !win.maximized);
    });

    bar?.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || phoneQuery.matches || (event.target as Element).closest(".win-controls")) return;
      event.preventDefault();
      const startX = event.clientX;
      const startY = event.clientY;
      let start = { ...win.rect };
      let moved = false;
      let snap: Snap = null;
      bar.setPointerCapture(event.pointerId);
      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 4) return;
        const area = workArea();
        if (!moved) {
          moved = true;
          win.el.classList.add("is-dragging");
          if (win.maximized || win.restore) {
            // Pulling a maximized or snapped window off: back to its size, under the pointer.
            const back = win.restore ?? defaultRect(win.id);
            const ratio = (startX - win.rect.x) / win.rect.width;
            win.maximized = false;
            win.restore = undefined;
            win.el.classList.remove("is-maximized");
            start = { ...back, x: startX - back.width * ratio, y: win.rect.y };
          }
        }
        win.rect = constrain({ ...start, x: start.x + dx, y: start.y + dy }, area);
        applyRect(win);
        snap = snapAt(ev.clientX, ev.clientY, area);
        snapPreview.hidden = snap === null;
        if (snap) {
          const rect = snapRect(snap, area);
          Object.assign(snapPreview.style, {
            left: `${rect.x}px`,
            top: `${rect.y}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            zIndex: String(win.z - 1),
          });
        }
      };
      const end = () => {
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", end);
        bar.removeEventListener("pointercancel", end);
        win.el.classList.remove("is-dragging");
        snapPreview.hidden = true;
        if (!moved) return;
        if (snap === "max") setMaximized(win, true);
        else if (snap) {
          const before = win.rect;
          win.rect = snapRect(snap, workArea());
          win.restore = before;
          win.el.classList.add("is-transitioning");
          window.setTimeout(() => win.el.classList.remove("is-transitioning"), 280);
          applyRect(win);
        }
        save();
      };
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", end);
      bar.addEventListener("pointercancel", end);
    });

    win.el.querySelectorAll<HTMLElement>("[data-edge]").forEach((handle) => {
      handle.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || phoneQuery.matches || win.maximized) return;
        event.preventDefault();
        const edge = handle.dataset.edge as Edge;
        const start = { ...win.rect };
        const startX = event.clientX;
        const startY = event.clientY;
        handle.setPointerCapture(event.pointerId);
        win.el.classList.add("is-resizing");
        const move = (ev: PointerEvent) => {
          win.rect = resize(start, edge, ev.clientX - startX, ev.clientY - startY, min, workArea());
          win.restore = undefined;
          applyRect(win);
        };
        const end = () => {
          handle.removeEventListener("pointermove", move);
          handle.removeEventListener("pointerup", end);
          handle.removeEventListener("pointercancel", end);
          win.el.classList.remove("is-resizing");
          save();
        };
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", end);
        handle.addEventListener("pointercancel", end);
      });
    });
  }

  /* ---------- whole-desktop actions ---------- */

  function showDesktop() {
    for (const win of wins.values()) if (!win.minimized) minimize(win.id);
  }

  function arrange() {
    const area = workArea();
    byZ()
      .filter((win) => !win.minimized)
      .forEach((win, index) => {
        win.maximized = false;
        win.restore = undefined;
        win.el.classList.remove("is-maximized");
        win.rect = cascade(win.rect, area, index);
        win.el.classList.add("is-transitioning");
        window.setTimeout(() => win.el.classList.remove("is-transitioning"), 280);
        applyRect(win);
      });
    save();
  }

  function resetLayout() {
    for (const id of [...wins.keys()]) close(id, { sync: false });
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // Nothing saved to remove.
    }
    syncAddress(false);
  }

  /** Open the window for a locale-neutral path; "/" shows the desktop. */
  function openPath(path: string, options: OpenOptions = {}): boolean {
    const id = windowForPath(stripLocale(path));
    if (id && exists(id)) return open(id, options);
    if (stripLocale(path) === "/") {
      showDesktop();
      return true;
    }
    return false;
  }

  /* ---------- history ---------- */

  window.addEventListener("popstate", (event) => {
    const state = event.state as HistoryState | null;
    const wanted = state?.desktop
      ? state.open
      : ([windowForPath(stripLocale(location.pathname))].filter(Boolean) as WindowId[]);
    // Close the pages opened after this entry, reopen the ones it had.
    for (const win of [...wins.values()]) {
      if (isRoute(win) && !wanted.includes(win.id)) close(win.id, { sync: false });
    }
    for (const id of wanted) open(id, { push: false, focus: false });
    const front = frontRoute();
    if (front) raise(front);
    document.title = front ? `${front.el.dataset.title} · ${siteName}` : homeTitle;
    syncDock();
    save();
  });

  /* ---------- viewport changes ---------- */

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (phoneQuery.matches) return;
      const area = workArea();
      for (const win of wins.values()) {
        win.rect = win.maximized ? maximizedRect(area) : constrain({ ...win.rect, ...fitSize(win.rect, area) }, area);
        applyRect(win);
      }
      save();
    }, 120);
  });

  /* ---------- start-up ---------- */

  /**
   * Adopt the page's own window, then bring back the rest of the session's
   * layout. Returns true on the first visit of the session (nothing saved).
   */
  function start(): boolean {
    const initial = layer.querySelector<HTMLElement>("section[data-window]:not([hidden]):not([data-persistent])");
    const initialId = (initial?.dataset.window as WindowId | undefined) ?? null;
    const saved = load();
    for (const state of [...(saved ?? [])].sort((a, b) => a.z - b.z)) {
      if (state.id === initialId) continue;
      // A phone starts on its home screen: anything else that was open (on a
      // wider screen, or before a reload) waits in the background.
      const restored = phoneQuery.matches ? { ...state, minimized: true } : state;
      open(state.id, { push: false, focus: false, animate: false, state: restored });
    }
    if (initialId) {
      const state = saved?.find((each) => each.id === initialId);
      open(initialId, { push: false, focus: false, animate: !state, state });
    }
    history.replaceState(historyState(), "", location.href);
    return saved === null;
  }

  return {
    start,
    open,
    openPath,
    close,
    minimize,
    showDesktop,
    arrange,
    resetLayout,
    toggleMaximize: (id: WindowId) => {
      const win = wins.get(id);
      if (win) setMaximized(win, !win.maximized);
    },
    isOpen: (id: WindowId) => wins.has(id) && !wins.get(id)!.minimized,
    isActive: (id: WindowId) => active?.id === id,
    has: (id: WindowId) => wins.has(id),
    exists,
    get active() {
      return active?.id ?? null;
    },
    onChange(listener: () => void) {
      changeListeners.add(listener);
    },
    on(event: "open" | "close", listener: Listener) {
      listeners[event].add(listener);
    },
  };
}

export type WindowManager = ReturnType<typeof createWindowManager>;
