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
uniform float uKick;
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
  // scroll energy: particles breathe outward with speed
  p *= 1.0 + uKick * (0.04 + 0.08 * aR);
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

type Prog = { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; a: Record<string, number> };

function compile(gl: WebGLRenderingContext, vs: string, fs: string, uniforms: string[], attribs: string[]): Prog {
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
  const u: Prog["u"] = {}, a: Prog["a"] = {};
  for (const n of uniforms) u[n] = gl.getUniformLocation(prog, n);
  for (const n of attribs) a[n] = gl.getAttribLocation(prog, n);
  return { prog, u, a };
}

const ROT = new Float32Array(9);
function rotMat(rx: number, ry: number): Float32Array {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  // R = Rx * Ry, column-major
  ROT[0] = cy; ROT[1] = sx * sy; ROT[2] = -cx * sy;
  ROT[3] = 0; ROT[4] = cx; ROT[5] = sx;
  ROT[6] = sy; ROT[7] = -sx * cy; ROT[8] = cx * cy;
  return ROT;
}

/** Same condition as the CSS/Tailwind `land` screen: text left, world right. */
export const LAND_QUERY = "(min-aspect-ratio: 105/100) and (min-width: 768px)";

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  mobile: boolean;
  reducedMotion: boolean;
}

export interface World {
  /** Continuous chapter position, 0..CHAPTERS-1 */
  setChapter(p: number): void;
  /** scroll delta in px for this frame */
  kick(v: number): void;
  destroy(): void;
}

export const CHAPTERS = POSES.length;

const MAIN_U = ["uP", "uRot", "uS", "uT", "uTime", "uSize", "uGlobeA", "uGlobeB", "uAccent", "uHub", "uCamZ", "uBase", "uAmber", "uFade", "uKick", "uGlobe"];
const ARC_U = ["uP", "uRot", "uS", "uTime", "uSize", "uCamZ", "uAmber", "uFade"];

export function createWorld({ canvas, mobile, reducedMotion }: WorldOptions): World | null {
  const ctxOpts: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    powerPreference: "default",
    failIfMajorPerformanceCaveat: true,
  };
  const gl = canvas.getContext("webgl", ctxOpts);
  if (!gl) return null;

  // --- CPU data (survives context loss) --------------------------------------
  const land = decodeLand(mobile ? 3600 : 7900);
  const N = land.length / 3;
  const r = rng(11);
  const rand = new Float32Array(N);
  for (let i = 0; i < N; i++) rand[i] = r();
  // shapes are generated lazily, the first time a segment needs them
  const gens = [() => land, () => phone(N, rng(21)), () => network(N, rng(31)), () => stack(N, rng(41)), () => ring(N, rng(51))];
  const shapes: (Float32Array | undefined)[] = [land];
  const shape = (i: number) => (shapes[i] ??= i === 0 ? land : shuffle(gens[i](), rng(100 + i)));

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
  const arcData = [new Float32Array(arcPos), new Float32Array(arcT), new Float32Array(arcSeed)];
  const arcCount = arcT.length;
  const BASE = new Float32Array(hex("#d4d4d8")), AMBER = new Float32Array(hex("#f59e0b"));
  const HUBV = new Float32Array(hub);

  // --- GPU state (rebuilt on context restore) -------------------------------
  let main!: Prog, arc!: Prog;
  let bufA!: WebGLBuffer, bufB!: WebGLBuffer, bufR!: WebGLBuffer, arcBufs!: WebGLBuffer[];
  let segA = -1;
  function initGL() {
    main = compile(gl!, VS, FS, MAIN_U, ["aA", "aB", "aR"]);
    arc = compile(gl!, ARC_VS, ARC_FS, ARC_U, ["aPos", "aT", "aSeed"]);
    bufA = gl!.createBuffer()!; bufB = gl!.createBuffer()!; bufR = gl!.createBuffer()!;
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bufR);
    gl!.bufferData(gl!.ARRAY_BUFFER, rand, gl!.STATIC_DRAW);
    arcBufs = arcData.map((d) => {
      const b = gl!.createBuffer()!;
      gl!.bindBuffer(gl!.ARRAY_BUFFER, b);
      gl!.bufferData(gl!.ARRAY_BUFFER, d, gl!.STATIC_DRAW);
      return b;
    });
    segA = -1;
    gl!.enable(gl!.BLEND);
    // additive colour; alpha channel accumulates with ONE so the premultiplied
    // compositor shows the light we wrote (no As² darkening)
    gl!.blendFuncSeparate(gl!.SRC_ALPHA, gl!.ONE, gl!.ONE, gl!.ONE);
    gl!.disable(gl!.DEPTH_TEST);
  }
  function setSegment(i: number) {
    if (i === segA) return;
    segA = i;
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bufA);
    gl!.bufferData(gl!.ARRAY_BUFFER, shape(i), gl!.DYNAMIC_DRAW);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bufB);
    gl!.bufferData(gl!.ARRAY_BUFFER, shape(Math.min(i + 1, CHAPTERS - 1)), gl!.DYNAMIC_DRAW);
  }
  initGL();

  // --- Layout ---------------------------------------------------------------
  const landMQ = matchMedia(LAND_QUERY);
  let camZ = 5, sizeBase = 1;
  const proj = new Float32Array(16);
  function layout() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    const maxPx = 3.2e6; // cap backing store
    if (cw * ch * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (cw * ch));
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    gl!.viewport(0, 0, canvas.width, canvas.height);

    const aspect = cw / ch;
    const tanY = Math.tan((35 * Math.PI) / 360), tanX = tanY * aspect;
    const landscape = landMQ.matches;
    camZ = landscape ? 1.3 / (0.7 * tanY) : 1.3 / (0.86 * Math.min(tanX, tanY));
    const offX = landscape ? 0.5 : 0;
    const offY = landscape ? 0 : aspect > 1 ? 0 : 0.36;
    const f = 1 / tanY;
    proj.set([f / aspect, 0, 0, 0, 0, f, 0, 0, -offX, -offY, -1.0002, -1, 0, 0, -0.2, 0]);
    const px = (mobile ? 2.3 : 2.1) * Math.max(0.85, Math.min(1.6, ch / 900));
    sizeBase = px * dpr * camZ;
  }

  // --- State ----------------------------------------------------------------
  let chapter = 0, shown = 0;
  let energy = 0, spinBoost = 0;
  let lastInput = performance.now();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    pointer.tx = (e.clientX / innerWidth - 0.5) * 0.4;
    pointer.ty = (e.clientY / innerHeight - 0.5) * 0.25;
    lastInput = performance.now();
  };
  if (!mobile && !reducedMotion) addEventListener("pointermove", onMove, { passive: true });

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const t0 = performance.now();
  let raf = 0, running = false, last = t0, lastDraw = 0, intro = reducedMotion ? 1 : 0;
  let lost = false;

  function bind(buf: WebGLBuffer, loc: number, size: number) {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
    gl!.enableVertexAttribArray(loc);
    gl!.vertexAttribPointer(loc, size, gl!.FLOAT, false, 0, 0);
  }

  function draw(now: number) {
    if (lost) return;
    const time = reducedMotion ? 0 : (now - t0) / 1000;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
    shown += (chapter - shown) * k;
    if (Math.abs(chapter - shown) < 1e-4) shown = chapter;
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);
    intro = Math.min(1, intro + dt / 1.2);
    energy *= Math.exp(-dt * 3.5);
    spinBoost += energy * dt * 0.9;

    const seg = Math.min(Math.floor(shown), CHAPTERS - 2);
    const t = Math.min(1, shown - seg);
    setSegment(seg);
    const A = POSES[seg], B = POSES[seg + 1];
    const e = t * t * (3 - 2 * t);
    const sway = Math.sin(time * 0.08) * lerp(A.spin, B.spin, e);
    const rot = rotMat(lerp(A.rx, B.rx, e) + pointer.y, lerp(A.ry, B.ry, e) + sway + pointer.x + spinBoost);
    const s = lerp(A.s, B.s, e);
    const U = main.u, Ua = arc.u;

    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);

    gl!.useProgram(main.prog);
    bind(bufA, main.a.aA, 3);
    bind(bufB, main.a.aB, 3);
    bind(bufR, main.a.aR, 1);
    gl!.uniformMatrix4fv(U.uP, false, proj);
    gl!.uniformMatrix3fv(U.uRot, false, rot);
    gl!.uniform1f(U.uS, s);
    gl!.uniform1f(U.uT, t);
    gl!.uniform1f(U.uTime, time);
    gl!.uniform1f(U.uSize, sizeBase);
    gl!.uniform1f(U.uGlobeA, A.globe);
    gl!.uniform1f(U.uGlobeB, B.globe);
    gl!.uniform1f(U.uAccent, lerp(A.accent, B.accent, e));
    gl!.uniform3fv(U.uHub, HUBV);
    gl!.uniform1f(U.uCamZ, camZ);
    gl!.uniform3fv(U.uBase, BASE);
    gl!.uniform3fv(U.uAmber, AMBER);
    gl!.uniform1f(U.uFade, intro);
    gl!.uniform1f(U.uKick, Math.min(1, Math.abs(energy)));
    gl!.uniform1f(U.uGlobe, lerp(A.globe, B.globe, e));
    gl!.drawArrays(gl!.POINTS, 0, N);
    gl!.disableVertexAttribArray(main.a.aA);
    gl!.disableVertexAttribArray(main.a.aB);
    gl!.disableVertexAttribArray(main.a.aR);

    const arcFade = intro * Math.max(0, 1 - shown * 3);
    if (arcFade > 0.01) {
      gl!.useProgram(arc.prog);
      bind(arcBufs[0], arc.a.aPos, 3);
      bind(arcBufs[1], arc.a.aT, 1);
      bind(arcBufs[2], arc.a.aSeed, 1);
      gl!.uniformMatrix4fv(Ua.uP, false, proj);
      gl!.uniformMatrix3fv(Ua.uRot, false, rot);
      gl!.uniform1f(Ua.uS, s);
      gl!.uniform1f(Ua.uTime, time);
      gl!.uniform1f(Ua.uSize, sizeBase * 1.5);
      gl!.uniform1f(Ua.uCamZ, camZ);
      gl!.uniform3fv(Ua.uAmber, AMBER);
      gl!.uniform1f(Ua.uFade, arcFade);
      gl!.drawArrays(gl!.POINTS, 0, arcCount);
      gl!.disableVertexAttribArray(arc.a.aPos);
      gl!.disableVertexAttribArray(arc.a.aT);
      gl!.disableVertexAttribArray(arc.a.aSeed);
    }
  }

  // Time-based frame budget: full rate (≤60 fps) while something moves,
  // 30 fps ambient on mobile (60 desktop), ~24 fps after 6 s without input.
  function frame(now: number) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const busy = Math.abs(chapter - shown) > 1e-3 || intro < 1 || Math.abs(energy) > 0.01;
    const idle = now - lastInput > 6000;
    const budget = busy ? 0 : idle ? 41 : mobile ? 32 : 16;
    const since = now - lastDraw;
    if (since < budget - 1) return;
    lastDraw = budget ? now - (since % budget) : now;
    draw(now);
  }
  function start() {
    if (running || reducedMotion || lost) return;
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
  const relayout = () => { layout(); if (!running) once(); };
  const ro = new ResizeObserver(relayout);
  ro.observe(canvas);
  landMQ.addEventListener("change", relayout);
  const onVis = () => (document.hidden ? stop() : reducedMotion ? once() : start());
  document.addEventListener("visibilitychange", onVis);

  const root = document.documentElement;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    stop();
    root.classList.remove("has-world");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    try {
      initGL();
      lost = false;
      layout();
      root.classList.add("has-world");
      if (reducedMotion) once();
      else start();
    } catch {
      /* stay hidden */
    }
  });

  if (reducedMotion) once();
  else start();

  return {
    setChapter(p) {
      chapter = Math.min(CHAPTERS - 1, Math.max(0, p));
      lastInput = performance.now();
      if (reducedMotion) once();
    },
    kick(v) {
      if (reducedMotion) return;
      const e = Math.max(-1.2, Math.min(1.2, v / 60));
      if (Math.abs(e) > Math.abs(energy)) energy = e;
    },
    destroy() {
      stop();
      ro.disconnect();
      landMQ.removeEventListener("change", relayout);
      removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
