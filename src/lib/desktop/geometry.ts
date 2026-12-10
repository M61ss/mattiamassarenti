/**
 * Window geometry for the desktop, kept free of the DOM so it can be tested.
 * All rectangles are in CSS pixels, relative to the viewport.
 */
import type { Size } from "./apps";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The area windows live in: below the top bar, above the dock. */
export interface WorkArea {
  top: number;
  bottom: number;
  width: number;
}

/** How much of a window must stay reachable when dragged off an edge. */
export const grip = { horizontal: 120, vertical: 44 };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** Fit a size inside the work area, keeping a small margin. */
export function fitSize(size: Size, area: WorkArea, margin = 16): Size {
  return {
    width: Math.round(Math.min(size.width, area.width - margin * 2)),
    height: Math.round(Math.min(size.height, area.bottom - area.top - margin * 2)),
  };
}

/**
 * Keep a window where its title bar can still be grabbed: it may hang off the
 * left, right and bottom edges, never above the top bar.
 */
export function constrain(rect: Rect, area: WorkArea): Rect {
  return {
    ...rect,
    x: Math.round(clamp(rect.x, grip.horizontal - rect.width, area.width - grip.horizontal)),
    y: Math.round(clamp(rect.y, area.top, area.bottom - grip.vertical)),
  };
}

/** Move a rectangle fully inside the work area (it must already fit). */
export function inside(rect: Rect, area: WorkArea, margin = 8): Rect {
  return {
    ...rect,
    x: Math.round(clamp(rect.x, margin, area.width - rect.width - margin)),
    y: Math.round(clamp(rect.y, area.top + margin, area.bottom - rect.height - margin)),
  };
}

/**
 * Where a new window opens: centred in the work area, stepped along a
 * diagonal for each window already open so none hides another exactly.
 */
export function cascade(size: Size, area: WorkArea, openCount: number, step = 28): Rect {
  const fitted = fitSize(size, area);
  const n = (openCount % 5) - 2;
  const x = (area.width - fitted.width) / 2 + n * step;
  const y = area.top + (area.bottom - area.top - fitted.height) / 2 + n * step;
  return inside({ x, y, ...fitted }, area);
}

export type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/** Resize from an edge or corner by a pointer delta, honouring the minimum size. */
export function resize(start: Rect, edge: Edge, dx: number, dy: number, min: Size, area: WorkArea): Rect {
  let { x, y, width, height } = start;
  if (edge.includes("e")) width = Math.max(min.width, start.width + dx);
  if (edge.includes("s")) height = Math.max(min.height, Math.min(start.height + dy, area.bottom - start.y));
  if (edge.includes("w")) {
    width = Math.max(min.width, start.width - dx);
    x = start.x + start.width - width;
  }
  if (edge.includes("n")) {
    const bottom = start.y + start.height;
    const top = clamp(start.y + dy, area.top, bottom - min.height);
    y = top;
    height = bottom - top;
  }
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

/** The whole work area, for a maximized window. */
export const maximized = (area: WorkArea): Rect => ({
  x: 0,
  y: area.top,
  width: area.width,
  height: area.bottom - area.top,
});
