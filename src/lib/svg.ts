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

export interface OrbitOptions {
  /** Radius of the orbit, which is a circle seen at an angle. */
  radius: number;
  /** How flat it looks: the ellipse's minor axis over its major axis (cosine of the tilt). */
  flatness: number;
  /** Rotation of the ellipse on screen, in degrees (SVG convention, clockwise). */
  rotate: number;
  /** Radius of the core it passes behind; within it, the far side of the orbit is hidden. */
  core: number;
  /** Width of the soft edge round the core. */
  edge?: number;
  /** Travel the other way round. */
  reverse?: boolean;
  samples?: number;
}

export interface OrbitFrames {
  /** `x,y;x,y;…` for `<animateMotion values>`, evenly spaced in time, first and last the same. */
  path: string;
  /** Matching `<animate>` values for the node's opacity. */
  opacity: string;
  /** Matching `<animate>` values for the node's scale (1 at the side, larger nearer the viewer). */
  scale: string;
}

const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * A node going round a tilted circular orbit at a steady speed. The far half of
 * the orbit is the upper one on screen (the orbit is seen from a little above),
 * so there the node is dimmer and smaller, and it disappears behind the core
 * instead of being drawn over it; on the near half it passes in front.
 */
export function orbitFrames({
  radius,
  flatness,
  rotate,
  core,
  edge = 24,
  reverse = false,
  samples = 120,
}: OrbitOptions): OrbitFrames {
  const angle = (rotate * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const path: string[] = [];
  const opacity: string[] = [];
  const scale: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const theta = ((reverse ? -1 : 1) * 2 * Math.PI * (i % samples)) / samples;
    const lx = radius * Math.cos(theta);
    const ly = radius * flatness * Math.sin(theta);
    const x = lx * cos - ly * sin;
    const y = lx * sin + ly * cos;
    // +1 nearest the viewer (bottom of the ellipse), -1 farthest (top).
    const depth = Math.sin(theta);
    const hidden = depth < 0 ? 1 - smoothstep(core - edge, core, Math.hypot(x, y)) : 0;
    path.push(`${round(x, 1)},${round(y, 1)}`);
    opacity.push(String(round((0.6 + 0.4 * (depth + 1) * 0.5) * (1 - hidden))));
    scale.push(String(round(1 + 0.25 * depth)));
  }
  return { path: path.join(";"), opacity: opacity.join(";"), scale: scale.join(";") };
}
