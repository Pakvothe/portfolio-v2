/**
 * Point-cloud shapes for each chapter. Every generator returns exactly N points
 * (xyz, roughly unit scale) so the shader can morph between any two of them.
 */

type Rng = () => number;

export function rng(seed = 7): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: Rng) {
  return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
}

/** Shuffle so points of one shape map to scattered points of the next (organic morph). */
export function shuffle(arr: Float32Array, r: Rng): Float32Array {
  const n = arr.length / 3;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    for (let k = 0; k < 3; k++) {
      const t = arr[i * 3 + k];
      arr[i * 3 + k] = arr[j * 3 + k];
      arr[j * 3 + k] = t;
    }
  }
  return arr;
}

/** Phone: rounded outline + app UI blocks on the screen. */
export function phone(n: number, r: Rng): Float32Array {
  const out = new Float32Array(n * 3);
  const W = 0.62, H = 1.25, RAD = 0.14;
  const outline = Math.floor(n * 0.34);
  const perim = 2 * (W * 2 + H * 2 - 8 * RAD) + 2 * Math.PI * RAD;
  for (let i = 0; i < n; i++) {
    let x: number, y: number, z = 0;
    if (i < outline) {
      // walk the rounded rectangle
      let d = r() * perim;
      const sx = W - RAD, sy = H - RAD;
      const segs: [number, () => [number, number]][] = [
        [2 * sx, () => [-sx + d, H]],
        [(Math.PI / 2) * RAD, () => { const a = Math.PI / 2 - d / RAD; return [sx + Math.cos(a) * RAD, sy + Math.sin(a) * RAD]; }],
        [2 * sy, () => [W, sy - d]],
        [(Math.PI / 2) * RAD, () => { const a = -d / RAD; return [sx + Math.cos(a) * RAD, -sy + Math.sin(a) * RAD]; }],
        [2 * sx, () => [sx - d, -H]],
        [(Math.PI / 2) * RAD, () => { const a = -Math.PI / 2 - d / RAD; return [-sx + Math.cos(a) * RAD, -sy + Math.sin(a) * RAD]; }],
        [2 * sy, () => [-W, -sy + d]],
        [(Math.PI / 2) * RAD, () => { const a = Math.PI - d / RAD; return [-sx + Math.cos(a) * RAD, sy + Math.sin(a) * RAD]; }],
      ];
      let p: [number, number] = [0, 0];
      for (const [len, f] of segs) {
        if (d <= len) { p = f(); break; }
        d -= len;
      }
      [x, y] = p;
      z = (r() - 0.5) * 0.06;
    } else {
      // UI blocks: header, balance card, list rows, tab bar
      const blocks: [number, number, number, number, number][] = [
        // cx, cy, w, h, weight
        [0, 0.98, 0.48, 0.05, 1],
        [0, 0.62, 0.5, 0.2, 4],
        [-0.25, 0.22, 0.2, 0.12, 1.4],
        [0, 0.22, 0.2, 0.12, 1.4],
        [0.25, 0.22, 0.2, 0.12, 1.4],
        [0, -0.12, 0.5, 0.06, 1.2],
        [0, -0.34, 0.5, 0.06, 1.2],
        [0, -0.56, 0.5, 0.06, 1.2],
        [0, -0.78, 0.5, 0.06, 1.2],
        [0, -1.08, 0.5, 0.05, 1],
      ];
      const total = blocks.reduce((a, b) => a + b[4], 0);
      let pick = r() * total, b = blocks[0];
      for (const bb of blocks) { if ((pick -= bb[4]) <= 0) { b = bb; break; } }
      x = b[0] + (r() - 0.5) * 2 * b[2];
      y = b[1] + (r() - 0.5) * 2 * b[3];
      z = 0.02 + r() * 0.03;
    }
    out.set([x, y, z], i * 3);
  }
  return out;
}

/** Network of nodes (squads, rails, providers) connected by edges. */
export const NETWORK_NODES: [number, number, number][] = [
  [0, 0, 0.2],
  [-0.95, 0.55, -0.2], [0.9, 0.7, -0.1], [-0.7, -0.75, 0.1],
  [0.85, -0.6, 0.3], [0.05, 1.05, -0.4], [-1.15, -0.05, 0.4],
  [1.2, 0.05, -0.35], [0.1, -1.1, -0.2],
];
export const NETWORK_EDGES: [number, number][] = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
  [1, 5], [2, 5], [2, 7], [4, 7], [4, 8], [3, 8], [3, 6], [1, 6],
];

export function network(n: number, r: Rng): Float32Array {
  const out = new Float32Array(n * 3);
  const nodeShare = 0.42;
  for (let i = 0; i < n; i++) {
    let p: [number, number, number];
    if (r() < nodeShare) {
      const k = Math.floor(r() * NETWORK_NODES.length);
      const c = NETWORK_NODES[k];
      const s = k === 0 ? 0.13 : 0.075;
      p = [c[0] + gauss(r) * s, c[1] + gauss(r) * s, c[2] + gauss(r) * s];
    } else {
      const [a, b] = NETWORK_EDGES[Math.floor(r() * NETWORK_EDGES.length)];
      const A = NETWORK_NODES[a], B = NETWORK_NODES[b], t = r();
      const j = 0.012;
      p = [
        A[0] + (B[0] - A[0]) * t + gauss(r) * j,
        A[1] + (B[1] - A[1]) * t + gauss(r) * j,
        A[2] + (B[2] - A[2]) * t + gauss(r) * j,
      ];
    }
    out.set(p, i * 3);
  }
  return out;
}

/** Three stacked plates (landing / dashboard / CLI): building a product in layers. */
export function stack(n: number, r: Rng): Float32Array {
  const out = new Float32Array(n * 3);
  const S = 0.85;
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(r() * 3);
    const y = (layer - 1) * 0.55;
    let x: number, z: number;
    if (r() < 0.45) {
      // plate edge
      const t = r() * 4, s = (r() - 0.5) * 2 * S;
      if (t < 1) { x = -S; z = s; } else if (t < 2) { x = S; z = s; } else if (t < 3) { x = s; z = -S; } else { x = s; z = S; }
    } else {
      // grid on the plate
      const g = 9;
      const onRow = r() < 0.5;
      const k = (Math.floor(r() * g) / (g - 1) - 0.5) * 2 * S;
      const s = (r() - 0.5) * 2 * S;
      x = onRow ? s : k;
      z = onRow ? k : s;
    }
    out.set([x, y + (r() - 0.5) * 0.015, z], i * 3);
  }
  return out;
}

/** Ring with a gentle spread: everything converges, the loop closes. */
export function ring(n: number, r: Rng): Float32Array {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const core = r() < 0.7;
    const rad = 1.05 + (core ? gauss(r) * 0.025 : gauss(r) * 0.14);
    const tilt = core ? gauss(r) * 0.02 : gauss(r) * 0.08;
    out.set([Math.cos(a) * rad, Math.sin(a) * rad, tilt], i * 3);
  }
  return out;
}
