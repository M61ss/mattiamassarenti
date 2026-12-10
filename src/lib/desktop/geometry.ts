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

/** The part of `a` inside `b`, or null when they do not overlap. */
export function intersection(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
}

/** How much of `bounds` the rectangles cover together, from 0 to 1; overlaps count once. */
export function coverage(rects: readonly Rect[], bounds: Rect): number {
  if (bounds.width <= 0 || bounds.height <= 0) return 0;
  const parts = rects.map((rect) => intersection(rect, bounds)).filter((rect): rect is Rect => rect !== null);
  // Sweep the vertical strips between window edges, adding the covered height of each.
  const xs = [...new Set(parts.flatMap((rect) => [rect.x, rect.x + rect.width]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const [left, right] = [xs[i]!, xs[i + 1]!];
    const spans = parts
      .filter((rect) => rect.x <= left && rect.x + rect.width >= right)
      .map((rect) => [rect.y, rect.y + rect.height] as const)
      .sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let end = -Infinity;
    for (const [top, bottom] of spans) {
      if (bottom <= end) continue;
      covered += bottom - Math.max(top, end);
      end = bottom;
    }
    area += covered * (right - left);
  }
  return area / (bounds.width * bounds.height);
}

export type PushDirection = "left" | "right" | "up" | "down";

export interface Pushed {
  x: number;
  y: number;
  /** Which way the box was pushed: pass it back next time so it keeps going the same way. */
  direction: PushDirection | null;
}

const directions: readonly PushDirection[] = ["left", "right", "up", "down"];

/** How far `box` must travel in `direction` to clear `obstacle` by `gap`. */
function exitDistance(box: Rect, obstacle: Rect, direction: PushDirection, gap: number): number {
  switch (direction) {
    case "left":
      return box.x + box.width - (obstacle.x - gap);
    case "right":
      return obstacle.x + obstacle.width + gap - box.x;
    case "up":
      return box.y + box.height - (obstacle.y - gap);
    case "down":
      return obstacle.y + obstacle.height + gap - box.y;
  }
}

function moved(box: Rect, direction: PushDirection, distance: number): Rect {
  const dx = direction === "left" ? -distance : direction === "right" ? distance : 0;
  const dy = direction === "up" ? -distance : direction === "down" ? distance : 0;
  return { ...box, x: box.x + dx, y: box.y + dy };
}

const within = (box: Rect, bounds: Rect) =>
  box.x >= bounds.x &&
  box.y >= bounds.y &&
  box.x + box.width <= bounds.x + bounds.width &&
  box.y + box.height <= bounds.y + bounds.height;

const overlapping = (a: Rect, b: Rect, gap: number) =>
  intersection({ x: a.x - gap, y: a.y - gap, width: a.width + gap * 2, height: a.height + gap * 2 }, b) !== null;

/** What a landing place costs, in pixels of travel (see `pushAway`). */
const penalty = { window: 100_000, turn: 1_000, text: 600, box: 160 };

/**
 * Shove boxes (the desktop icons) out from under obstacles (the windows), as
 * if the windows pushed them aside. A box under a window leaves it by one of
 * the four ways that stay inside `bounds`, the cheapest by distance plus
 * penalties: landing under a window rules a way out, turning from the way it
 * was pushed last time costs more than anything else (so it is carried along
 * with the window rather than jumping to its other side), and landing on the
 * `avoid` areas (text on the wallpaper) or on another box costs extra. Two
 * boxes that end up on top of each other are parted by moving whichever is
 * cheaper to move. A box with nowhere to go stays where it ends up. Returns
 * each box's offset from its home position.
 */
export function pushAway(
  homes: readonly Rect[],
  obstacles: readonly Rect[],
  bounds: Rect,
  previous: readonly (PushDirection | null)[] = [],
  gap = 12,
  avoid: readonly Rect[] = [],
): Pushed[] {
  const boxes = homes.map((home) => ({ ...home }));
  const ways: (PushDirection | null)[] = homes.map(() => null);

  /** The cheapest way for box `i` out of `obstacle`, or null if none stays in bounds. */
  const bestWay = (i: number, obstacle: Rect, spacing: number, skip = -1) => {
    const box = boxes[i]!;
    const preferred = ways[i] ?? previous[i] ?? null;
    let best: { direction: PushDirection; rect: Rect; cost: number } | null = null;
    for (const direction of directions) {
      const distance = exitDistance(box, obstacle, direction, spacing);
      const rect = moved(box, direction, distance);
      if (!within(rect, bounds)) continue;
      const cost =
        distance +
        (obstacles.some((each) => overlapping(rect, each, gap)) ? penalty.window : 0) +
        (avoid.some((area) => overlapping(rect, area, 0)) ? penalty.text : 0) +
        (boxes.some((each, j) => j !== i && j !== skip && overlapping(rect, each, 0)) ? penalty.box : 0) +
        (preferred && direction !== preferred ? penalty.turn : 0);
      if (!best || cost < best.cost) best = { direction, rect, cost };
    }
    return best;
  };

  const apply = (i: number, way: { direction: PushDirection; rect: Rect }) => {
    boxes[i] = way.rect;
    ways[i] = way.direction;
  };

  for (let round = 0; round < 10; round++) {
    let changed = false;
    boxes.forEach((_, i) => {
      for (const obstacle of obstacles) {
        if (!overlapping(boxes[i]!, obstacle, gap)) continue;
        const way = bestWay(i, obstacle, gap);
        if (way) {
          apply(i, way);
          changed = true;
        }
      }
    });
    // Boxes on top of each other: move whichever of the two is cheaper to move.
    boxes.forEach((_, i) => {
      boxes.forEach((_, j) => {
        if (i >= j || !overlapping(boxes[i]!, boxes[j]!, 0)) return;
        const moveJ = bestWay(j, boxes[i]!, gap / 2, i);
        const moveI = bestWay(i, boxes[j]!, gap / 2, j);
        if (moveJ && (!moveI || moveJ.cost <= moveI.cost)) apply(j, moveJ);
        else if (moveI) apply(i, moveI);
        else return;
        changed = true;
      });
    });
    if (!changed) break;
  }

  return boxes.map((box, i) => ({ x: box.x - homes[i]!.x, y: box.y - homes[i]!.y, direction: ways[i]! }));
}
