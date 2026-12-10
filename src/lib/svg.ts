/**
 * Geometry helpers for the HUD widgets. Angles are in degrees, measured
 * clockwise from 12 o'clock, so they read like a clock face.
 */

export type Point = readonly [number, number];

export const round = (value: number, digits = 2): number => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export function polar(radius: number, degrees: number, cx = 0, cy = 0): Point {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [round(cx + radius * Math.cos(radians)), round(cy + radius * Math.sin(radians))];
}

/** SVG path for a circular arc from `start` to `end` degrees (clockwise). */
export function arcPath(radius: number, start: number, end: number, cx = 0, cy = 0): string {
  const sweep = end - start;
  if (Math.abs(sweep) >= 360) {
    const [x1, y1] = polar(radius, 0, cx, cy);
    const [x2, y2] = polar(radius, 180, cx, cy);
    return `M ${x1} ${y1} A ${radius} ${radius} 0 1 1 ${x2} ${y2} A ${radius} ${radius} 0 1 1 ${x1} ${y1}`;
  }
  const [x1, y1] = polar(radius, start, cx, cy);
  const [x2, y2] = polar(radius, end, cx, cy);
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0;
  const direction = sweep >= 0 ? 1 : 0;
  return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} ${direction} ${x2} ${y2}`;
}

/** Length of an arc, used to set stroke-dasharray for draw-on animations. */
export const arcLength = (radius: number, degrees: number): number =>
  round((Math.PI * radius * Math.abs(degrees)) / 180);

export interface Tick {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  major: boolean;
}

export interface TickOptions {
  /** Every n-th tick is a major tick. */
  majorEvery?: number;
  /** Extra length of major ticks, pointing inwards. */
  majorExtra?: number;
  /** Arc to cover, defaults to the full circle. */
  start?: number;
  end?: number;
}

/** Radial ticks along a circle, pointing inwards from `radius`. */
export function radialTicks(
  count: number,
  radius: number,
  length: number,
  { majorEvery = 0, majorExtra = length, start = 0, end = 360 }: TickOptions = {},
): Tick[] {
  const full = Math.abs(end - start) >= 360;
  const step = (end - start) / (full ? count : Math.max(count - 1, 1));
  return Array.from({ length: count }, (_, index) => {
    const major = majorEvery > 0 && index % majorEvery === 0;
    const angle = start + index * step;
    const [x1, y1] = polar(radius, angle);
    const [x2, y2] = polar(radius - length - (major ? majorExtra : 0), angle);
    return { x1, y1, x2, y2, major };
  });
}

/**
 * Deterministic pseudo-random sequence (mulberry32), so decorative data looks
 * organic but renders the same on every build and causes no hydration drift.
 */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Split a circle into segments: lengths in degrees separated by a gap. */
export function segmentsFromPattern(pattern: readonly number[], gap: number, offset = 0): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  let cursor = offset;
  for (const length of pattern) {
    result.push([cursor, cursor + length]);
    cursor += length + gap;
  }
  return result;
}
