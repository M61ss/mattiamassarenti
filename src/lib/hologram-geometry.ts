/**
 * Geometry for the Home hologram: an original "neural core". A geodesic
 * sphere, three layers of neurons wired together inside it, and an
 * exploded shell of twenty panels that drift outwards along their normals.
 */

export type Vec3 = [number, number, number];

/** Line tone: 0 cyan, 1 dim cyan, 2 white core. */
export type LineTone = 0 | 1 | 2;

export interface HologramGeometry {
  /** xyz per vertex, two vertices per line. */
  lines: Float32Array;
  /** Per line vertex: tone, panel id (-1 when not a panel), then explode direction xyz. */
  lineAttributes: Float32Array;
  /** xyz per point. */
  points: Float32Array;
  panelCount: number;
}

const T = (1 + Math.sqrt(5)) / 2;

const normalize = ([x, y, z]: Vec3): Vec3 => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};
const scale = ([x, y, z]: Vec3, s: number): Vec3 => [x * s, y * s, z * s];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const ICOSAHEDRON_VERTICES: Vec3[] = (
  [
    [-1, T, 0],
    [1, T, 0],
    [-1, -T, 0],
    [1, -T, 0],
    [0, -1, T],
    [0, 1, T],
    [0, -1, -T],
    [0, 1, -T],
    [T, 0, -1],
    [T, 0, 1],
    [-T, 0, -1],
    [-T, 0, 1],
  ] as Vec3[]
).map(normalize);

export const ICOSAHEDRON_FACES: Array<[number, number, number]> = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],
  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],
  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],
  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
];

/** Unique edges of a once-subdivided icosahedron projected on the unit sphere. */
export function geodesicEdges(): Array<[Vec3, Vec3]> {
  const vertices: Vec3[] = [...ICOSAHEDRON_VERTICES];
  const midpointCache = new Map<string, number>();
  const midpoint = (a: number, b: number): number => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    const cached = midpointCache.get(key);
    if (cached !== undefined) return cached;
    vertices.push(normalize(mix(vertices[a]!, vertices[b]!, 0.5)));
    midpointCache.set(key, vertices.length - 1);
    return vertices.length - 1;
  };
  const edges = new Set<string>();
  const addEdge = (a: number, b: number) => edges.add(a < b ? `${a}-${b}` : `${b}-${a}`);
  for (const [a, b, c] of ICOSAHEDRON_FACES) {
    const ab = midpoint(a, b);
    const bc = midpoint(b, c);
    const ca = midpoint(c, a);
    for (const [x, y, z] of [
      [a, ab, ca],
      [b, bc, ab],
      [c, ca, bc],
      [ab, bc, ca],
    ] as const) {
      addEdge(x, y);
      addEdge(y, z);
      addEdge(z, x);
    }
  }
  return [...edges].map((key) => {
    const [a, b] = key.split("-").map(Number) as [number, number];
    return [vertices[a]!, vertices[b]!];
  });
}

/** Neuron positions: rings stacked along the vertical axis. */
export function neuronLayers(counts: readonly number[] = [6, 9, 6], spacing = 0.42, radius = 0.5): Vec3[][] {
  const middle = (counts.length - 1) / 2;
  return counts.map((count, layer) => {
    const y = (layer - middle) * spacing;
    const r = radius * (layer === Math.round(middle) ? 1.15 : 0.85);
    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 + layer * 0.35;
      return [Math.cos(angle) * r, y, Math.sin(angle) * r] as Vec3;
    });
  });
}

export function buildHologram(): HologramGeometry {
  const lines: number[] = [];
  const attributes: number[] = [];
  const push = (a: Vec3, b: Vec3, tone: LineTone, panel = -1, direction: Vec3 = [0, 0, 0]) => {
    lines.push(...a, ...b);
    attributes.push(tone, panel, ...direction, tone, panel, ...direction);
  };

  // Geodesic sphere
  for (const [a, b] of geodesicEdges()) push(scale(a, 0.95), scale(b, 0.95), 1);

  // Neural layers wired all-to-all between consecutive layers
  const layers = neuronLayers();
  for (let layer = 0; layer < layers.length - 1; layer += 1) {
    for (const from of layers[layer]!) for (const to of layers[layer + 1]!) push(from, to, 1);
  }
  // Ring around each layer
  for (const layer of layers) layer.forEach((node, index) => push(node, layer[(index + 1) % layer.length]!, 0));

  // Exploded shell: each face shrunk towards its centroid, offset outwards later in the shader
  ICOSAHEDRON_FACES.forEach(([a, b, c], panel) => {
    const corners = [a, b, c].map((index) => scale(ICOSAHEDRON_VERTICES[index]!, 1.32));
    const centroid = scale(
      corners.reduce<Vec3>((sum, v) => [sum[0] + v[0], sum[1] + v[1], sum[2] + v[2]], [0, 0, 0]),
      1 / 3,
    );
    const shrunk = corners.map((corner) => mix(centroid, corner, 0.82));
    const direction = normalize(centroid);
    for (let i = 0; i < 3; i += 1) push(shrunk[i]!, shrunk[(i + 1) % 3]!, 0, panel, direction);
    // Inner bracket line for detail
    push(mix(shrunk[0]!, shrunk[1]!, 0.25), mix(shrunk[0]!, shrunk[2]!, 0.25), 2, panel, direction);
  });

  const points = [...layers.flat(), [0, 0, 0] as Vec3].flatMap((p) => p);

  return {
    lines: new Float32Array(lines),
    lineAttributes: new Float32Array(attributes),
    points: new Float32Array(points),
    panelCount: ICOSAHEDRON_FACES.length,
  };
}
