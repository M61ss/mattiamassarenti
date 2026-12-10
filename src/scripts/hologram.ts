/**
 * Tiny WebGL renderer for the Home hologram. No library: two shader
 * programs, additive blending, depth-faded lines. It pauses when the canvas
 * is off-screen or the tab is hidden, and renders a single still frame for
 * visitors who prefer reduced motion.
 */
import { buildHologram } from "../lib/hologram-geometry";

const LINE_VERTEX = `
attribute vec3 aPosition;
attribute float aTone;
attribute float aPanel;
attribute vec3 aDirection;
uniform mat4 uMatrix;
uniform float uTime;
uniform float uHighlight;
varying float vTone;
varying float vDepth;
varying float vHighlight;
void main() {
  float drift = aPanel < 0.0 ? 0.0 : 0.16 + 0.12 * sin(uTime * 0.55 + aPanel * 1.7);
  float lifted = aPanel == uHighlight ? 0.22 : 0.0;
  vec3 position = aPosition + aDirection * (drift + lifted);
  vec4 clip = uMatrix * vec4(position, 1.0);
  gl_Position = clip;
  vTone = aTone;
  vDepth = clamp((clip.z - 2.0) / 3.2, 0.0, 1.0);
  vHighlight = aPanel == uHighlight ? 1.0 : 0.0;
}`;

const LINE_FRAGMENT = `
precision mediump float;
varying float vTone;
varying float vDepth;
varying float vHighlight;
void main() {
  vec3 cyan = vec3(0.31, 0.82, 1.0);
  vec3 dim = vec3(0.12, 0.50, 0.65);
  vec3 core = vec3(0.91, 0.98, 1.0);
  vec3 amber = vec3(1.0, 0.70, 0.28);
  vec3 color = vTone < 0.5 ? cyan : (vTone < 1.5 ? dim : core);
  float alpha = vTone < 0.5 ? 0.85 : (vTone < 1.5 ? 0.32 : 0.9);
  color = mix(color, amber, vHighlight);
  alpha = mix(alpha, 1.0, vHighlight);
  float fade = mix(1.0, 0.18, vDepth);
  vec3 light = color * alpha * fade;
  // Premultiplied output whose alpha follows brightness: dim lines stay see-through.
  gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)));
}`;

const POINT_VERTEX = `
attribute vec3 aPosition;
uniform mat4 uMatrix;
uniform float uSize;
uniform float uTime;
varying float vPulse;
void main() {
  vec4 clip = uMatrix * vec4(aPosition, 1.0);
  gl_Position = clip;
  vPulse = 0.65 + 0.35 * sin(uTime * 2.1 + aPosition.x * 7.0 + aPosition.y * 5.0);
  gl_PointSize = uSize * (1.5 - clamp((clip.z - 2.0) / 3.2, 0.0, 1.0) * 0.7);
}`;

const POINT_FRAGMENT = `
precision mediump float;
varying float vPulse;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float glow = smoothstep(0.5, 0.0, d);
  float core = smoothstep(0.18, 0.0, d);
  vec3 color = mix(vec3(0.31, 0.82, 1.0) * glow, vec3(0.91, 0.98, 1.0), core) * vPulse;
  gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)));
}`;

type Mat4 = Float32Array;

function perspective(fov: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fov / 2);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row]! * b[col * 4 + k]!;
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

/** Rotation around Y then X, followed by a translation along -Z. */
function modelView(yaw: number, pitch: number, distance: number): Mat4 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);
  return new Float32Array([cy, sx * sy, -cx * sy, 0, 0, cx, sx, 0, sy, -sx * cy, cx * cy, 0, 0, 0, -distance, 1]);
}

function compile(gl: WebGLRenderingContext, vertex: string, fragment: string): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

export interface HologramHandle {
  destroy(): void;
}

export interface HologramOptions {
  /** Called when the inspected panel changes, with its index. */
  onInspect?: (panel: number) => void;
  /** Pointer offset in [-1, 1] used for parallax tilt. */
  pointer?: { x: number; y: number };
}

export function startHologram(canvas: HTMLCanvasElement, options: HologramOptions = {}): HologramHandle | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const linePrg = compile(gl, LINE_VERTEX, LINE_FRAGMENT);
  const pointPrg = compile(gl, POINT_VERTEX, POINT_FRAGMENT);
  if (!linePrg || !pointPrg) return null;

  const geometry = buildHologram();
  const lineBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.lines, gl.STATIC_DRAW);
  const attributeBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, attributeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.lineAttributes, gl.STATIC_DRAW);
  const pointBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.points, gl.STATIC_DRAW);

  const lineCount = geometry.lines.length / 3;
  const pointCount = geometry.points.length / 3;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE); // additive: crossings brighten, like projected light
  gl.clearColor(0, 0, 0, 0);

  let width = 0;
  let height = 0;
  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.round(canvas.clientWidth * ratio);
    height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
  };

  let highlight = 0;
  let lastSwitch = 0;
  let tiltX = 0;
  let tiltY = 0;

  const draw = (time: number) => {
    resize();
    const seconds = time / 1000;
    if (!reducedMotion && seconds - lastSwitch > 2.6) {
      lastSwitch = seconds;
      highlight = (highlight + 7) % geometry.panelCount;
      options.onInspect?.(highlight);
    }
    const target = options.pointer ?? { x: 0, y: 0 };
    tiltX += (target.y * 0.25 - tiltX) * 0.05;
    tiltY += (target.x * 0.35 - tiltY) * 0.05;
    const yaw = (reducedMotion ? 0.6 : seconds * 0.22) + tiltY;
    const pitch = 0.32 + tiltX + (reducedMotion ? 0 : Math.sin(seconds * 0.3) * 0.06);
    const matrix = multiply(perspective(0.72, width / Math.max(height, 1), 0.1, 20), modelView(yaw, pitch, 4.4));

    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(linePrg);
    gl.uniformMatrix4fv(gl.getUniformLocation(linePrg, "uMatrix"), false, matrix);
    gl.uniform1f(gl.getUniformLocation(linePrg, "uTime"), reducedMotion ? 0 : seconds);
    gl.uniform1f(gl.getUniformLocation(linePrg, "uHighlight"), highlight);
    const aPosition = gl.getAttribLocation(linePrg, "aPosition");
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, attributeBuffer);
    const stride = 5 * 4;
    const aTone = gl.getAttribLocation(linePrg, "aTone");
    const aPanel = gl.getAttribLocation(linePrg, "aPanel");
    const aDirection = gl.getAttribLocation(linePrg, "aDirection");
    gl.enableVertexAttribArray(aTone);
    gl.vertexAttribPointer(aTone, 1, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aPanel);
    gl.vertexAttribPointer(aPanel, 1, gl.FLOAT, false, stride, 4);
    gl.enableVertexAttribArray(aDirection);
    gl.vertexAttribPointer(aDirection, 3, gl.FLOAT, false, stride, 8);
    gl.drawArrays(gl.LINES, 0, lineCount);
    gl.disableVertexAttribArray(aTone);
    gl.disableVertexAttribArray(aPanel);
    gl.disableVertexAttribArray(aDirection);

    gl.useProgram(pointPrg);
    gl.uniformMatrix4fv(gl.getUniformLocation(pointPrg, "uMatrix"), false, matrix);
    gl.uniform1f(gl.getUniformLocation(pointPrg, "uTime"), reducedMotion ? 0 : seconds);
    gl.uniform1f(gl.getUniformLocation(pointPrg, "uSize"), 9 * Math.min(window.devicePixelRatio || 1, 2));
    const pPosition = gl.getAttribLocation(pointPrg, "aPosition");
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
    gl.enableVertexAttribArray(pPosition);
    gl.vertexAttribPointer(pPosition, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, pointCount);
  };

  let frame = 0;
  let visible = true;
  const loop = (time: number) => {
    draw(time);
    frame = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
  };
  const resume = () => {
    if (!frame && visible && !document.hidden && !reducedMotion) frame = requestAnimationFrame(loop);
  };

  const observer = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    resume();
  });
  observer.observe(canvas);
  const onVisibility = () => resume();
  document.addEventListener("visibilitychange", onVisibility);

  if (reducedMotion) draw(0);
  else frame = requestAnimationFrame(loop);
  options.onInspect?.(highlight);
  canvas.dataset.ready = "true";

  return {
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
