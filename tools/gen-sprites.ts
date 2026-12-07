/**
 * Sprite generator (SPEC §6.3): a top-down motorcycle with rider, one frame per lean angle,
 * rendered to the PNG sprite sheet the app draws.
 *
 *   node tools/gen-sprites.ts [chromePath]     (Node ≥ 22.18 runs TypeScript directly)
 *
 * Writes sprites/reference/bike-3d.svg (the frames as an SVG symbol sheet, the source for
 * sprites/template.png) and renders it into the app's PNG sheet format
 * (tools/sprites/contract.mjs) as src/assets/bikes/classic/, the default Preview bike.
 *
 * The bike and rider are a small 3D model built from primitives (tori for tyres, cylinders,
 * ellipsoids and rounded boxes). For each frame the rider takes a hang-off posture and the
 * front end steers in the bike's own frame; then the whole model is leaned about the ground
 * contact line and seen from straight above (orthographic), with flat shading, back faces
 * culled and faces painted from the ground up. Offline only: the output is plain SVG.
 *
 * Frame contract (keep it if the art is replaced by hand): ids bike-R50 … bike-0 … bike-L50
 * in 10° steps, L = leaning left; units are metres; x forward, y to the rider's left;
 * origin at the middle of the wheelbase on the ground; total length about 2.05 m.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { BODY_PX, CELL, COLS, FRAMES, SHEET_H, SHEET_W } from './sprites/contract.mjs';

export const FRAME_ANGLES = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50];
export const frameId = (deg: number) => (deg === 0 ? 'bike-0' : `bike-${deg > 0 ? 'L' : 'R'}${Math.abs(deg)}`);

// ---- vectors --------------------------------------------------------------------------
type V = [number, number, number];
const DEG = Math.PI / 180;
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V): V => mul(a, 1 / (len(a) || 1));
const lerp = (a: V, b: V, t: number): V => add(a, mul(sub(b, a), t));
/** Rotate p about the axis through o with unit direction k by angle a (Rodrigues). */
function rotAxis(p: V, o: V, k: V, a: number): V {
  const v = sub(p, o);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return add(o, add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c))));
}
/** Two unit vectors perpendicular to u (and each other), the first as close to `hint` as possible. */
function frameFor(u: V, hint: V = [0, 1, 0]): [V, V] {
  let v = sub(hint, mul(u, dot(hint, u)));
  if (len(v) < 1e-6) v = sub([0, 0, 1], mul(u, u[2]));
  v = norm(v);
  return [v, cross(u, v)];
}

// ---- mesh -----------------------------------------------------------------------------
interface Face {
  pts: V[];
  color: string;
  /** Visible from both sides (flat discs). */
  two?: boolean;
}
type Mesh = Face[];

/** Faces of a surface sampled on a (nu+1) × (nv+1) grid; quads are oriented away from `inside(i, j)`. */
function grid(nu: number, nv: number, at: (u: number, v: number) => V, inside: (u: number, v: number) => V, color: string): Mesh {
  const out: Mesh = [];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      // Drop repeated corners (poles).
      const pts = q.filter((p, k) => len(sub(p, q[(k + 3) % 4]!)) > 1e-7);
      if (pts.length < 3) continue;
      const n = cross(sub(pts[1]!, pts[0]!), sub(pts[2]!, pts[0]!));
      const c = mul(pts.reduce(add), 1 / pts.length);
      if (dot(n, sub(c, inside(i + 0.5, j + 0.5))) < 0) pts.reverse();
      out.push({ pts, color });
    }
  return out;
}

const spow = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;

/**
 * Superellipsoid at c with axes (u, v, w) and radii r. e = 1 is an ellipsoid; smaller e
 * squares it off (0.3 ≈ a rounded box).
 */
function blob(c: V, axes: [V, V, V], r: V, color: string, e = 1, nu = 12, nv = 6): Mesh {
  const [U, Vv, W] = axes;
  return grid(
    nu,
    nv,
    (i, j) => {
      const lon = (i / nu) * 2 * Math.PI;
      const lat = -Math.PI / 2 + (j / nv) * Math.PI;
      const cl = spow(Math.cos(lat), e);
      return add(c, add(add(mul(U, r[0] * cl * spow(Math.cos(lon), e)), mul(Vv, r[1] * cl * spow(Math.sin(lon), e))), mul(W, r[2] * spow(Math.sin(lat), e))));
    },
    () => c,
    color,
  );
}
const AXES: [V, V, V] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
/** Rounded body stretched between two points (limbs, torso). */
function limb(a: V, b: V, r: number, color: string, rSide = r, hint: V = [0, 1, 0]): Mesh {
  const u = norm(sub(b, a));
  const [v, w] = frameFor(u, hint);
  return blob(lerp(a, b, 0.5), [u, v, w], [len(sub(b, a)) / 2 + r * 0.6, rSide, r], color, 1, 8, 5);
}
/** Cylinder from a to b, with caps. */
function tube(a: V, b: V, r: number, color: string, n = 8): Mesh {
  const u = norm(sub(b, a));
  const [v, w] = frameFor(u, [0, 0, 1]);
  const ring = (c: V, k: number) => add(c, add(mul(v, r * Math.cos((k / n) * 2 * Math.PI)), mul(w, r * Math.sin((k / n) * 2 * Math.PI))));
  const out: Mesh = grid(n, 1, (i, j) => ring(j ? b : a, i), (_, j) => lerp(a, b, j), color);
  for (const [c, s] of [
    [a, -1],
    [b, 1],
  ] as const) {
    const pts = Array.from({ length: n }, (_, k) => ring(c, k));
    if (dot(cross(sub(pts[1]!, pts[0]!), sub(pts[2]!, pts[0]!)), mul(u, s)) < 0) pts.reverse();
    out.push({ pts, color });
  }
  return out;
}
/** Tyre: a torus around the axle (along y) with a squarish cross-section. */
function tyre(c: V, rOuter: number, width: number, color: string): Mesh {
  const rr = 0.07; // radial half-height of the section
  const R0 = rOuter - rr;
  const nu = 18;
  const nv = 6;
  const at = (i: number, j: number): V => {
    const a = (i / nu) * 2 * Math.PI;
    const b = (j / nv) * 2 * Math.PI;
    const radial = R0 + rr * spow(Math.cos(b), 0.6);
    return [c[0] + radial * Math.cos(a), c[1] + (width / 2) * spow(Math.sin(b), 0.6), c[2] + radial * Math.sin(a)];
  };
  return grid(nu, nv, at, (i) => [c[0] + R0 * Math.cos((i / nu) * 2 * Math.PI), c[1], c[2] + R0 * Math.sin((i / nu) * 2 * Math.PI)], color);
}
/** Wheel disc (rim and hub), seen when the bike leans. */
function disc(c: V, r: number, y: number, color: string, n = 18): Face {
  return { pts: Array.from({ length: n }, (_, k) => [c[0] + r * Math.cos((k / n) * 2 * Math.PI), c[1] + y, c[2] + r * Math.sin((k / n) * 2 * Math.PI)] as V), color, two: true };
}

const transform = (m: Mesh, f: (p: V) => V): Mesh => m.map((face) => ({ ...face, pts: face.pts.map(f) }));

// ---- the model ------------------------------------------------------------------------
const C = {
  tyre: '#26272b',
  rim: '#868e96',
  fork: '#ced4da',
  forkLow: '#495057',
  frame: '#343a40',
  engine: '#5c636a',
  chrome: '#c9ced3',
  accent: '#e8590c',
  white: '#f1f3f5',
  seat: '#25262b',
  bar: '#2b2d31',
  jacket: '#1c64b4',
  jacketLight: '#e9ecef',
  pants: '#163a63',
  boots: '#212529',
  gloves: '#212529',
  helmet: '#f8f9fa',
  helmetStripe: '#e8590c',
  visor: '#1f2328',
};

const WHEELBASE = 1.42;
const FRONT: V = [WHEELBASE / 2, 0, 0.3];
const REAR: V = [-WHEELBASE / 2, 0, 0.3];
const RAKE = 25 * DEG;
const STEER_AXIS = norm([-Math.sin(RAKE), 0, Math.cos(RAKE)]);
const HEAD: V = [0.5, 0, 0.98]; // top of the steering head

/** Front end (wheel, forks, mudguard, number plate, bars) before steering; returns the grips too. */
function frontEnd(): { mesh: Mesh[]; grips: [V, V] } {
  const mesh: Mesh[] = [];
  mesh.push(tyre(FRONT, 0.3, 0.12, C.tyre));
  mesh.push([disc(FRONT, 0.2, 0.035, C.rim)], [disc(FRONT, 0.2, -0.035, C.rim)]);
  for (const s of [1, -1]) {
    const bottom: V = [FRONT[0], 0.085 * s, FRONT[2]];
    const top = add(HEAD, [0.03, 0.085 * s, -0.02]);
    mesh.push(tube(bottom, lerp(bottom, top, 0.45), 0.032, C.forkLow, 6), tube(lerp(bottom, top, 0.45), top, 0.026, C.fork, 6));
  }
  // Front mudguard (supermoto: close to the tyre) and number plate.
  mesh.push(blob(add(FRONT, [0.04, 0, 0.33]), AXES, [0.24, 0.065, 0.025], C.white, 0.6, 10, 4));
  mesh.push(blob(add(HEAD, [0.13, 0, -0.08]), [norm([Math.cos(RAKE), 0, Math.sin(RAKE)]), [0, 1, 0], norm([-Math.sin(RAKE), 0, Math.cos(RAKE)])], [0.03, 0.12, 0.12], C.accent, 0.35, 8, 4));
  // Bars: a wide tapered motocross bar, swept back, with grips.
  const clamp = add(HEAD, [0.0, 0, 0.06]);
  const grip = (s: number): V => [clamp[0] - 0.09, 0.39 * s, clamp[2] + 0.05];
  const bend = (s: number): V => [clamp[0] - 0.02, 0.24 * s, clamp[2] + 0.07];
  for (const s of [1, -1]) {
    mesh.push(tube([clamp[0], 0.02 * s, clamp[2] + 0.04], bend(s), 0.014, C.bar, 6), tube(bend(s), grip(s), 0.014, C.bar, 6));
    mesh.push(tube(add(grip(s), [0, -0.1 * s, 0]), add(grip(s), [0, 0.02 * s, 0]), 0.022, C.seat, 6));
    // Hand guard.
    mesh.push(blob(add(grip(s), [0.07, -0.04 * s, 0.01]), AXES, [0.05, 0.08, 0.02], C.white, 0.5, 8, 4));
  }
  mesh.push(blob(add(clamp, [0, 0, 0.0]), AXES, [0.05, 0.07, 0.03], C.frame, 0.5, 8, 4));
  return { mesh, grips: [add(grip(1), [0, -0.05, 0]), add(grip(-1), [0, 0.05, 0])] };
}

function bikeBody(): Mesh[] {
  const m: Mesh[] = [];
  m.push(tyre(REAR, 0.3, 0.17, C.tyre));
  m.push([disc(REAR, 0.2, 0.06, C.rim)], [disc(REAR, 0.2, -0.06, C.rim)]);
  // Swingarm.
  for (const s of [1, -1]) m.push(tube([-0.12, 0.1 * s, 0.36], [REAR[0], 0.1 * s, REAR[2]], 0.03, C.frame, 6));
  // Engine and frame.
  m.push(blob([0.06, 0, 0.42], AXES, [0.24, 0.16, 0.17], C.engine, 0.4, 12, 6));
  m.push(blob([0.06, 0.16, 0.42], AXES, [0.1, 0.03, 0.08], C.chrome, 0.6, 8, 4)); // clutch cover (left)
  for (const s of [1, -1]) m.push(tube(add(HEAD, [0, 0.06 * s, -0.08]), [-0.18, 0.12 * s, 0.55], 0.03, C.frame, 6));
  // Tank with side shrouds, seat, side panels and tail.
  m.push(blob([0.24, 0, 0.86], AXES, [0.27, 0.15, 0.11], C.accent, 0.75, 14, 6));
  for (const s of [1, -1]) m.push(blob([0.3, 0.15 * s, 0.76], [norm([1, 0, -0.25]), [0, 1, 0], norm([0.25, 0, 1])], [0.2, 0.035, 0.12], C.white, 0.5, 10, 6));
  m.push(blob([-0.3, 0, 0.9], [norm([1, 0, 0.08]), [0, 1, 0], norm([-0.08, 0, 1])], [0.36, 0.12, 0.05], C.seat, 0.45, 14, 6));
  for (const s of [1, -1]) m.push(blob([-0.42, 0.11 * s, 0.8], [norm([1, 0, 0.15]), [0, 1, 0], norm([-0.15, 0, 1])], [0.24, 0.03, 0.08], C.accent, 0.5, 8, 4));
  m.push(blob([-0.86, 0, 0.9], [norm([1, 0, 0.2]), [0, 1, 0], norm([-0.2, 0, 1])], [0.18, 0.07, 0.03], C.white, 0.5, 10, 4));
  // Exhaust, right side, upswept.
  m.push(tube([0.1, -0.12, 0.3], [-0.25, -0.17, 0.42], 0.03, C.chrome, 6));
  m.push(tube([-0.25, -0.17, 0.42], [-0.72, -0.17, 0.68], 0.055, C.chrome, 8));
  // Footpegs.
  for (const s of [1, -1]) m.push(tube([-0.1, 0.12 * s, 0.34], [-0.1, 0.22 * s, 0.34], 0.015, C.frame, 5));
  return m;
}

/** Rider in hang-off posture for lean sign s (1 left, −1 right) and amount k (0 upright … 1 full). */
function rider(s: number, k: number, grips: [V, V]): Mesh[] {
  const m: Mesh[] = [];
  const hip: V = [-0.24, 0.13 * s * k, 0.99 - 0.04 * k];
  // The upper body leans further than the bike, about the hips; the head leads.
  const extra = 9 * DEG * k * s;
  const body = (p: V) => rotAxis(p, hip, [1, 0, 0], extra);
  const chest = body(add(hip, [0.2, 0.04 * s * k, 0.3]));
  const neck = body(add(hip, [0.28, 0.06 * s * k, 0.42]));
  const head = add(body(add(hip, [0.36, 0.08 * s * k, 0.55])), [0, 0.05 * s * k, 0]);
  const shoulder = (side: number) => body(add(hip, [0.28, 0.2 * side + 0.05 * s * k, 0.38]));
  const peg = (side: number): V => [-0.1, 0.2 * side, 0.36];
  const knee = (side: number): V => (side === s && k > 0 ? [0.12, side * (0.22 + 0.2 * k), 0.68 - 0.12 * k] : [0.16, side * (0.2 + 0.02 * k), 0.74]);

  for (const side of [1, -1]) {
    const hipSide = add(hip, [0, 0.1 * side, -0.02]);
    const kn = knee(side);
    const ft = peg(side);
    m.push(limb(hipSide, kn, 0.075, C.pants, 0.08));
    m.push(limb(kn, ft, 0.058, C.pants));
    m.push(blob(add(ft, [0.06, 0.02 * side, 0]), [norm(sub(add(ft, [0.06, 0, 0]), kn)), [0, 1, 0], [0, 0, 1]], [0.13, 0.05, 0.06], C.boots, 0.7, 8, 4));
    // Arms: elbow out and up between shoulder and grip.
    const sh = shoulder(side);
    const g = grips[side === 1 ? 0 : 1];
    const elbow = add(lerp(sh, g, 0.5), [-0.04, 0.12 * side, 0.02]);
    m.push(limb(sh, elbow, 0.058, C.jacket), limb(elbow, g, 0.05, C.jacketLight));
    m.push(blob(g, AXES, [0.05, 0.045, 0.04], C.gloves, 0.8, 6, 4));
  }
  m.push(blob(hip, AXES, [0.15, 0.17, 0.11], C.pants, 0.8, 10, 6));
  // Torso: from the hips to the shoulders, broad across.
  const up = norm(sub(chest, hip));
  m.push(blob(lerp(hip, chest, 0.6), [up, ...frameFor(up)], [0.25, 0.2, 0.13], C.jacket, 0.9, 12, 6));
  m.push(limb(chest, neck, 0.06, C.jacket));
  // Helmet with a stripe and the visor to the front.
  m.push(blob(head, AXES, [0.155, 0.135, 0.14], C.helmet, 1, 12, 6));
  m.push(blob(add(head, [-0.01, 0, 0.115]), AXES, [0.13, 0.03, 0.04], C.helmetStripe, 1, 10, 4));
  m.push(blob(add(head, [0.1, 0, -0.01]), AXES, [0.06, 0.1, 0.06], C.visor, 1, 10, 6));
  return m;
}

// ---- rendering ------------------------------------------------------------------------
const LIGHT = norm([0.35, 0.3, 0.9]);
const shade = (hex: string, n: V): string => {
  const k = 0.42 + 0.58 * Math.max(0, dot(n, LIGHT));
  const c = [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
const f = (n: number) => +n.toFixed(3);

/** Convex hull of 2D points (monotone chain). */
function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [];
  for (const q of p) {
    while (lo.length >= 2 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: [number, number][] = [];
  for (const q of p.reverse()) {
    while (up.length >= 2 && cr(up[up.length - 2]!, up[up.length - 1]!, q) <= 0) up.pop();
    up.push(q);
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

const OUTLINE = '#1b1c20';
const OUTLINE_W = 0.022;
/** Faces are grown by this much around their centre, so neighbours overlap and no seams show. */
const SEAM = 0.003;

function frame(deg: number): string {
  const th = deg * DEG;
  const s = Math.sign(deg) || 1;
  const k = Math.min(1, Math.abs(deg) / 40);
  // Steering into the turn, about the raked steering axis.
  const steer = th * 0.5; // gymkhana-tight: ~25° of bar at 50° lean (a 3 m turn at 40° wants ~25°)
  const front = frontEnd();
  const steerP = (p: V) => rotAxis(p, HEAD, STEER_AXIS, steer);
  const grips = front.grips.map(steerP) as [V, V];
  const parts: Mesh[] = [...bikeBody(), ...front.mesh.map((m) => transform(m, steerP)), ...rider(deg === 0 ? 1 : s, deg === 0 ? 0 : k, grips)];
  // Lean about the ground line (x axis): the top goes to +y for a left lean.
  const lean = (p: V): V => [p[0], p[1] * Math.cos(th) + p[2] * Math.sin(th), -p[1] * Math.sin(th) + p[2] * Math.cos(th)];
  // Each part: outline (its hull, drawn first) and visible faces painted bottom-up; parts
  // are painted bottom-up by their mean height.
  const drawn = parts
    .map((part) => {
      const leaned = transform(part, lean);
      const all = leaned.flatMap((fc) => fc.pts);
      const z = all.reduce((a, p) => a + p[2], 0) / all.length;
      const faces = leaned
        .map((face) => {
          const n = norm(cross(sub(face.pts[1]!, face.pts[0]!), sub(face.pts[2]!, face.pts[0]!)));
          const fz = face.pts.reduce((a, p) => a + p[2], 0) / face.pts.length;
          return { face, n: face.two && n[2] < 0 ? mul(n, -1) : n, z: fz };
        })
        .filter((x) => x.n[2] > 1e-4)
        .sort((a, b) => a.z - b.z);
      return { z, faces, outline: hull(all.map((p) => [p[0], p[1]] as [number, number])) };
    })
    .sort((a, b) => a.z - b.z);
  const out: string[] = [];
  for (const part of drawn) {
    if (part.outline.length >= 3) out.push(`<path d="M${part.outline.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${OUTLINE}" stroke="${OUTLINE}" stroke-width="${OUTLINE_W}" stroke-linejoin="round"/>`);
    for (const { face, n } of part.faces) {
      const pts = face.pts;
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
      const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const d = pts
        .map((p) => {
          const dx = p[0] - cx;
          const dy = p[1] - cy;
          const l = Math.hypot(dx, dy) || 1;
          return `${f(p[0] + (dx / l) * SEAM)} ${f(p[1] + (dy / l) * SEAM)}`;
        })
        .join('L');
      out.push(`<path d="M${d}Z" fill="${shade(face.color, n)}"/>`);
    }
  }
  return `<g id="${frameId(deg)}">${out.join('')}</g>`;
}

/** Bike length (front tyre to tail) of the upright model, metres. */
export function modelLength(): number {
  const front = frontEnd();
  const pts = [...bikeBody(), ...front.mesh].flat().flatMap((fc) => fc.pts);
  return Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
}

export function sheet(): string {
  const frames = FRAME_ANGLES.map(frame).join('\n    ');
  // Standalone preview: one row of frames (y flipped so the bike's left is up).
  const preview = FRAME_ANGLES.map((d, i) => `<use href="#${frameId(d)}" transform="matrix(0 -1 -1 0 ${-13.75 + i * 2.5} 0)"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-15 -1.5 30 3">
  <!-- Generated by tools/gen-sprites.ts. Frame contract: see that file. -->
  <defs>
    ${frames}
  </defs>
  ${preview}
</svg>
`;
}

/** The left-lean frames laid out as a PNG sheet (contract.mjs): nose up, mid-wheelbase at each cell centre. */
async function renderSheet(svg: string, lengthM: number, exe: string): Promise<Buffer> {
  const defs = /<defs>([\s\S]*)<\/defs>/.exec(svg)![1];
  const k = BODY_PX / lengthM;
  const uses = FRAMES.map((deg, i) => {
    const cx = (i % COLS) * CELL + CELL / 2;
    const cy = Math.floor(i / COLS) * CELL + CELL / 2;
    return `<use href="#${frameId(deg)}" transform="matrix(0 ${-k} ${-k} 0 ${cx} ${cy})"/>`;
  }).join('');
  const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: SHEET_W, height: SHEET_H } });
    await page.setContent(`<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}" height="${SHEET_H}"><defs>${defs}</defs>${uses}</svg></body></html>`);
    return await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: SHEET_W, height: SHEET_H } });
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const svg = sheet();
  const ref = resolve(root, 'sprites/reference/bike-3d.svg');
  mkdirSync(dirname(ref), { recursive: true });
  writeFileSync(ref, svg);
  console.log(`wrote ${ref}`);
  const lengthM = +modelLength().toFixed(2);
  const dir = resolve(root, 'src/assets/bikes/classic');
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'sheet.png'), await renderSheet(svg, lengthM, process.argv[2] ?? process.env.CHROME ?? '/usr/bin/chromium-browser'));
  writeFileSync(resolve(dir, 'bike.json'), JSON.stringify({ name: 'Classic', lengthM }, null, 2) + '\n');
  console.log(`wrote ${dir}/sheet.png and bike.json (length ${lengthM} m)`);
}
