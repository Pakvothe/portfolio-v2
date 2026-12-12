/**
 * Raw WebGL particle world. One point cloud morphs between chapter shapes
 * (globe → phone → network → stack → ring), driven by scroll. Corridor arcs
 * are a second, tiny point buffer shown only in the globe chapter.
 * No three.js: two programs, two draw calls, a few KB.
 */
import { LAND_B64 } from "./land-dots";
import { network, phone, ring, rng, shuffle, stack } from "./shapes";

const HUB: [number, number] = [-34.6, -58.4];
const CORRIDORS: [number, number][] = [
  [-23.55, -46.63], [19.43, -99.13], [25.76, -80.19], [40.71, -74.0],
  [4.71, -74.07], [-33.45, -70.66], [40.42, -3.7],
];

/** Per chapter: rotation (x, y), scale, globe-ness (back-face fade), accent amount. */
interface Pose { rx: number; ry: number; s: number; globe: number; accent: number; spin: number }
const POSES: Pose[] = [
  { rx: -0.12, ry: -0.45, s: 1.0, globe: 1, accent: 0.0, spin: 0.25 }, // globe
  { rx: 0.05, ry: -0.35, s: 0.95, globe: 0, accent: 0.25, spin: 0.35 }, // phone
  { rx: 0.25, ry: 0.4, s: 1.0, globe: 0, accent: 0.5, spin: 0.6 }, // network
  { rx: 0.55, ry: 0.75, s: 1.05, globe: 0, accent: 0.3, spin: 0.5 }, // stack
  { rx: 0.0, ry: 0.0, s: 0.95, globe: 0, accent: 0.9, spin: 0.15 }, // ring
];

function latLon(lat: number, lon: number, r = 1): [number, number, number] {
  const phi = ((90 - lat) * Math.PI) / 180;
  const th = ((lon + 180) * Math.PI) / 180;
  return [-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)];
}

function decodeLand(maxPoints: number): Float32Array {
  const bin = atob(LAND_B64);
  const n0 = bin.length >> 2; // 2 int16 per point
  const step = Math.max(1, Math.ceil(n0 / maxPoints));
  const n = Math.floor(n0 / step);
  const out = new Float32Array(n * 3);
  const rd = (i: number) => {
    const v = bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8);
    return (v << 16) >> 16; // sign-extend int16 (little endian)
  };
  for (let j = 0; j < n; j++) {
    const o = j * step * 4;
    const [x, y, z] = latLon(rd(o) / 100, rd(o + 2) / 100);
    out[j * 3] = x; out[j * 3 + 1] = y; out[j * 3 + 2] = z;
  }
  return out;
}

const VS = `
attribute vec3 aA;
attribute vec3 aB;
attribute float aR;
uniform mat4 uP;
uniform mat3 uRot;
uniform float uS;
uniform float uT;
uniform float uTime;
uniform float uSize;
uniform float uGlobeA;
uniform float uGlobeB;
uniform float uAccent;
uniform vec3 uHub;
uniform float uCamZ;
varying float vA;
varying float vHi;
void main() {
  // staggered morph: each point leaves at its own moment
  float d = aR * 0.45;
  float t = smoothstep(d, d + 0.55, uT);
  vec3 p = mix(aA, aB, t);
  // swirl in the middle of the flight
  float mid = t * (1.0 - t) * 4.0;
  p += mid * 0.35 * vec3(sin(aR * 40.0 + uTime), cos(aR * 31.0 + uTime * 0.8), sin(aR * 23.0));
  vec3 w = uRot * (p * uS);
  // back-face fade for the globe chapter only
  float globe = mix(uGlobeA, uGlobeB, t);
  float facing = dot(normalize(w), vec3(0.0, 0.0, 1.0));
  float fade = mix(1.0, smoothstep(-0.1, 0.55, facing), globe);
  // depth fade for the rest
  fade *= mix(0.55 + 0.45 * smoothstep(-1.2, 1.0, w.z), 1.0, globe);
  float hub = smoothstep(0.35, 0.0, distance(aA, uHub)) * (1.0 - t) * uGlobeA;
  float tw = 0.5 + 0.5 * sin(uTime * 1.7 + aR * 60.0);
  vHi = max(hub, step(1.0 - uAccent * 0.35, aR) * tw);
  vA = fade * (0.5 + mid * 0.4);
  vec4 mv = vec4(w.x, w.y, w.z - uCamZ, 1.0);
  gl_Position = uP * mv;
  gl_PointSize = uSize * (1.0 + vHi * 0.6 + mid * 0.5 + (1.0 - globe) * 0.35) / -mv.z;
}`;

const FS = `
precision mediump float;
uniform vec3 uBase;
uniform vec3 uAmber;
uniform float uFade;
uniform float uGlobe;
varying float vA;
varying float vHi;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = dot(c, c);
  if (r > 0.25) discard;
  vec3 col = mix(uBase, uAmber, vHi);
  gl_FragColor = vec4(col, (vA * mix(0.95, 0.6, uGlobe) + vHi * 0.35) * uFade);
}`;

const ARC_VS = `
attribute vec3 aPos;
attribute float aT;
attribute float aSeed;
uniform mat4 uP;
uniform mat3 uRot;
uniform float uS;
uniform float uTime;
uniform float uSize;
uniform float uCamZ;
varying float vA;
void main() {
  float head = fract(uTime * 0.22 + aSeed);
  float d = head - aT;
  float pulse = d >= 0.0 ? exp(-d * 18.0) : 0.0;
  vec3 w = uRot * (aPos * uS);
  float occl = smoothstep(-0.35, 0.1, dot(normalize(w), vec3(0.0, 0.0, 1.0)));
  vA = (0.14 + pulse) * occl;
  vec4 mv = vec4(w.x, w.y, w.z - uCamZ, 1.0);
  gl_Position = uP * mv;
  gl_PointSize = uSize * (0.7 + pulse) / -mv.z;
}`;

const ARC_FS = `
precision mediump float;
uniform vec3 uAmber;
uniform float uFade;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = dot(c, c);
  if (r > 0.25) discard;
  gl_FragColor = vec4(uAmber, vA * (1.0 - r * 4.0) * uFade);
}`;

// sRGB hex → 0..1 (we render straight to an sRGB canvas, no linear conversion)
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

function compile(gl: WebGLRenderingContext, vs: string, fs: string) {
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link");
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const a = (n: string) => gl.getAttribLocation(prog, n);
  return { prog, u, a };
}

function rotMat(rx: number, ry: number): Float32Array {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  // R = Rx * Ry, column-major
  return new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
}

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  mobile: boolean;
  reducedMotion: boolean;
}

export interface World {
  /** Continuous chapter position, 0..CHAPTERS-1 */
  setChapter(p: number): void;
  destroy(): void;
}

export const CHAPTERS = POSES.length;

export function createWorld({ canvas, mobile, reducedMotion }: WorldOptions): World | null {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: false,
    powerPreference: "default",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  // --- Shapes ---------------------------------------------------------------
  const land = decodeLand(mobile ? 3600 : 7900);
  const N = land.length / 3;
  const r = rng(11);
  const shapes = [land, shuffle(phone(N, r), r), shuffle(network(N, r), r), shuffle(stack(N, r), r), shuffle(ring(N, r), r)];
  const rand = new Float32Array(N);
  for (let i = 0; i < N; i++) rand[i] = r();

  const main = compile(gl, VS, FS);
  const bufA = gl.createBuffer()!, bufB = gl.createBuffer()!, bufR = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, bufR);
  gl.bufferData(gl.ARRAY_BUFFER, rand, gl.STATIC_DRAW);
  let segA = -1;
  function setSegment(i: number) {
    if (i === segA) return;
    segA = i;
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bufA);
    gl!.bufferData(gl!.ARRAY_BUFFER, shapes[i], gl!.DYNAMIC_DRAW);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bufB);
    gl!.bufferData(gl!.ARRAY_BUFFER, shapes[Math.min(i + 1, shapes.length - 1)], gl!.DYNAMIC_DRAW);
  }

  // --- Arcs -----------------------------------------------------------------
  const SAMPLES = mobile ? 70 : 120;
  const arcPos: number[] = [], arcT: number[] = [], arcSeed: number[] = [];
  const hub = latLon(...HUB);
  CORRIDORS.forEach((dst, k) => {
    const b = latLon(...dst);
    const dist = Math.hypot(b[0] - hub[0], b[1] - hub[1], b[2] - hub[2]);
    for (let i = 0; i < SAMPLES; i++) {
      const t = i / (SAMPLES - 1);
      const p = [0, 1, 2].map((j) => hub[j] + (b[j] - hub[j]) * t);
      const len = Math.hypot(p[0], p[1], p[2]);
      const lift = 1 + dist * 0.35 * Math.sin(Math.PI * t);
      arcPos.push(...p.map((v) => (v / len) * lift));
      arcT.push(t);
      arcSeed.push(k / CORRIDORS.length);
    }
  });
  const arc = compile(gl, ARC_VS, ARC_FS);
  const arcBufs = [new Float32Array(arcPos), new Float32Array(arcT), new Float32Array(arcSeed)].map((d) => {
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return b;
  });
  const arcCount = arcT.length;

  const BASE = hex("#d4d4d8"), AMBER = hex("#f59e0b");

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.disable(gl.DEPTH_TEST);

  // --- Layout ---------------------------------------------------------------
  let W = 1, H = 1, dpr = 1, camZ = 5, sizeBase = 1;
  const proj = new Float32Array(16);
  function layout() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    // cap backing store at ~2.4 MP
    const maxPx = 2.4e6;
    if (cw * ch * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (cw * ch));
    W = Math.round(cw * dpr); H = Math.round(ch * dpr);
    canvas.width = W; canvas.height = H;
    gl!.viewport(0, 0, W, H);

    const aspect = cw / ch;
    const fovY = (35 * Math.PI) / 180;
    const tanY = Math.tan(fovY / 2), tanX = tanY * aspect;
    const landscape = aspect > 1.05;
    // object radius ~1.3: landscape fits 70% of half-height, portrait 86% of half-width
    camZ = landscape ? 1.3 / (0.7 * tanY) : 1.3 / (0.86 * tanX);
    // shift: landscape → right side; portrait → upper part
    const offX = landscape ? 0.5 : 0;
    const offY = landscape ? 0 : 0.34;
    const f = 1 / tanY;
    proj.set([f / aspect, 0, 0, 0, 0, f, 0, 0, -offX, -offY, -1.0002, -1, 0, 0, -0.2, 0]);
    // keep apparent dot size consistent across screens (reference 900 px tall)
    const px = (mobile ? 2.3 : 2.1) * Math.max(0.85, Math.min(1.6, ch / 900));
    sizeBase = px * dpr * camZ;
    dirty = true;
  }

  // --- State ----------------------------------------------------------------
  let chapter = 0, shown = 0, dirty = true;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    pointer.tx = (e.clientX / innerWidth - 0.5) * 0.4;
    pointer.ty = (e.clientY / innerHeight - 0.5) * 0.25;
  };
  if (!mobile && !reducedMotion) addEventListener("pointermove", onMove, { passive: true });

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const t0 = performance.now();
  let raf = 0, running = false, last = t0, intro = reducedMotion ? 1 : 0;

  function draw(now: number) {
    const time = reducedMotion ? 0 : (now - t0) / 1000;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    // ease the displayed chapter toward the scroll target (smooth, also on jumps)
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
    shown += (chapter - shown) * k;
    if (Math.abs(chapter - shown) < 1e-4) shown = chapter;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    intro = Math.min(1, intro + dt / 1.2);

    const seg = Math.min(Math.floor(shown), CHAPTERS - 2);
    const t = Math.min(1, shown - seg);
    setSegment(seg);
    const A = POSES[seg], B = POSES[seg + 1];
    const e = t * t * (3 - 2 * t);
    const sway = Math.sin(time * 0.08) * lerp(A.spin, B.spin, e);
    const rot = rotMat(lerp(A.rx, B.rx, e) + pointer.y, lerp(A.ry, B.ry, e) + sway + pointer.x);
    const s = lerp(A.s, B.s, e);

    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);

    // main cloud
    gl!.useProgram(main.prog);
    const bind = (buf: WebGLBuffer, loc: number, size: number) => {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
      gl!.enableVertexAttribArray(loc);
      gl!.vertexAttribPointer(loc, size, gl!.FLOAT, false, 0, 0);
    };
    bind(bufA, main.a("aA"), 3);
    bind(bufB, main.a("aB"), 3);
    bind(bufR, main.a("aR"), 1);
    gl!.uniformMatrix4fv(main.u("uP"), false, proj);
    gl!.uniformMatrix3fv(main.u("uRot"), false, rot);
    gl!.uniform1f(main.u("uS"), s);
    gl!.uniform1f(main.u("uT"), t);
    gl!.uniform1f(main.u("uTime"), time);
    gl!.uniform1f(main.u("uSize"), sizeBase);
    gl!.uniform1f(main.u("uGlobeA"), A.globe);
    gl!.uniform1f(main.u("uGlobeB"), B.globe);
    gl!.uniform1f(main.u("uAccent"), lerp(A.accent, B.accent, e));
    gl!.uniform3fv(main.u("uHub"), hub);
    gl!.uniform1f(main.u("uCamZ"), camZ);
    gl!.uniform3fv(main.u("uBase"), BASE);
    gl!.uniform3fv(main.u("uAmber"), AMBER);
    gl!.uniform1f(main.u("uFade"), intro);
    gl!.uniform1f(main.u("uGlobe"), lerp(A.globe, B.globe, e));
    gl!.drawArrays(gl!.POINTS, 0, N);
    for (const n of ["aA", "aB", "aR"]) gl!.disableVertexAttribArray(main.a(n));

    // corridor arcs (globe chapter only)
    const arcFade = intro * Math.max(0, 1 - shown * 3);
    if (arcFade > 0.01) {
      gl!.useProgram(arc.prog);
      bind(arcBufs[0], arc.a("aPos"), 3);
      bind(arcBufs[1], arc.a("aT"), 1);
      bind(arcBufs[2], arc.a("aSeed"), 1);
      gl!.uniformMatrix4fv(arc.u("uP"), false, proj);
      gl!.uniformMatrix3fv(arc.u("uRot"), false, rot);
      gl!.uniform1f(arc.u("uS"), s);
      gl!.uniform1f(arc.u("uTime"), time);
      gl!.uniform1f(arc.u("uSize"), sizeBase * 1.5);
      gl!.uniform1f(arc.u("uCamZ"), camZ);
      gl!.uniform3fv(arc.u("uAmber"), AMBER);
      gl!.uniform1f(arc.u("uFade"), arcFade);
      gl!.drawArrays(gl!.POINTS, 0, arcCount);
      for (const n of ["aPos", "aT", "aSeed"]) gl!.disableVertexAttribArray(arc.a(n));
    }
    dirty = false;
  }

  // Mobile: ~30 fps when nothing moves, full rate while morphing.
  let skip = false;
  function frame(now: number) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const busy = Math.abs(chapter - shown) > 1e-3 || intro < 1;
    if (mobile && !busy) {
      skip = !skip;
      if (skip) return;
    }
    draw(now);
  }
  function start() {
    if (running || reducedMotion) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }
  const once = () => requestAnimationFrame((n) => draw(n));

  layout();
  const ro = new ResizeObserver(() => { layout(); if (!running) once(); });
  ro.observe(canvas);
  const onVis = () => (document.hidden ? stop() : reducedMotion ? once() : start());
  document.addEventListener("visibilitychange", onVis);

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stop(); canvas.style.display = "none"; });

  if (reducedMotion) once();
  else start();

  return {
    setChapter(p) {
      chapter = Math.min(CHAPTERS - 1, Math.max(0, p));
      if (reducedMotion) once();
      else if (!dirty) dirty = true;
    },
    destroy() {
      stop();
      ro.disconnect();
      removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
