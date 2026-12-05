/**
 * Speed profile over a path (SPEC §6.1): a forward/backward pass under four limits.
 *  - curvature:  v ≤ √(a_lat/|κ|), a_lat = g·tan(maxLean)
 *  - roll rate:  v ≤ (leanRate·g/|dκ/ds|)^(1/3)
 *  - top speed:  v ≤ vMax
 *  - accel / brake on the forward / backward pass; the run starts and ends at rest.
 *
 * The geometric (f = 0) path has curvature steps where a line meets an arc. For the sim
 * only, κ is box-filtered over `minTransition` metres, which turns each step into a
 * linear ramp and keeps dκ/ds finite.
 *
 * Lean is reported for steady cornering, θ = atan(v²κ/g), positive to the left.
 */
import { segOffsets } from '../geometry/sample';
import type { Path } from '../geometry/types';
import type { SimParams } from '../model/types';

export const G = 9.81;
const DEG = Math.PI / 180;

export interface SimResult {
  /** Arc length at each sample, metres. */
  s: Float64Array;
  /** Time at each sample, seconds. */
  t: Float64Array;
  /** Speed, m/s. */
  v: Float64Array;
  /** Lean angle, radians; + = left. */
  lean: Float64Array;
  /** Smoothed signed curvature used by the sim, 1/m. */
  kappa: Float64Array;
  /** Run time, seconds. */
  time: number;
  length: number;
}

export interface SimOptions {
  /** Sample spacing, metres. */
  ds?: number;
  /** Safety iterations that enforce the lean-rate bound including the accel term. */
  maxFixIter?: number;
}

/** Integral of κ from 0 to s (κ is piecewise constant on the geometric path). */
function kappaIntegral(path: Path): (s: number) => number {
  const off = segOffsets(path);
  const base: number[] = [];
  let acc = 0;
  path.segs.forEach((seg) => {
    base.push(acc);
    acc += seg.kind === 'arc' ? seg.s * (seg.len / seg.r) : 0;
  });
  const n = path.segs.length;
  return (s: number) => {
    if (n === 0) return 0;
    const x = Math.max(0, Math.min(path.length, s));
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (off[mid]! <= x) lo = mid;
      else hi = mid - 1;
    }
    const seg = path.segs[lo]!;
    const k = seg.kind === 'arc' ? seg.s / seg.r : 0;
    return base[lo]! + k * (x - off[lo]!);
  };
}

/** Steady-state lean for speed v on curvature κ. */
export const leanFor = (v: number, kappa: number): number => Math.atan((v * v * kappa) / G);

export function simulate(path: Path, p: SimParams, o: SimOptions = {}): SimResult {
  const L = path.length;
  const ds0 = o.ds ?? 0.05;
  const n = Math.max(2, Math.ceil(L / ds0) + 1);
  const ds = L / (n - 1);
  const s = new Float64Array(n);
  const kappa = new Float64Array(n);
  const K = kappaIntegral(path);
  const w = Math.max(p.minTransition, 1e-6);
  for (let i = 0; i < n; i++) {
    s[i] = i * ds;
    // Box filter of width w, shrunk near the ends so it stays inside [0, L].
    const a = Math.max(0, s[i]! - w / 2);
    const b = Math.min(L, s[i]! + w / 2);
    kappa[i] = b > a ? (K(b) - K(a)) / (b - a) : 0;
  }

  const aLat = G * Math.tan(p.maxLeanDeg * DEG);
  const leanRate = p.leanRateDeg * DEG;
  const vLim = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.abs(kappa[i]!);
    const dk = Math.abs((kappa[Math.min(n - 1, i + 1)]! - kappa[Math.max(0, i - 1)]!) / ((Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * ds || 1));
    let v = p.vMax;
    if (k > 1e-12) v = Math.min(v, Math.sqrt(aLat / k));
    if (dk > 1e-12) v = Math.min(v, Math.cbrt((leanRate * G) / dk));
    vLim[i] = v;
  }

  const v = new Float64Array(n);
  const t = new Float64Array(n);
  const lean = new Float64Array(n);
  const passes = () => {
    v[0] = 0;
    for (let i = 1; i < n; i++) v[i] = Math.min(vLim[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * p.accel * ds));
    v[n - 1] = 0;
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * p.brake * ds));
    t[0] = 0;
    for (let i = 1; i < n; i++) t[i] = t[i - 1]! + (2 * ds) / Math.max(1e-9, v[i - 1]! + v[i]!);
    for (let i = 0; i < n; i++) lean[i] = leanFor(v[i]!, kappa[i]!);
  };
  passes();

  // The roll-rate cap above ignores the 2·v·a·κ part of dθ/dt (lean changing because
  // speed changes on a curve). Where the actual rate still exceeds the limit, lower the
  // cap locally and run the passes again.
  const maxIter = o.maxFixIter ?? 60;
  for (let it = 0; it < maxIter; it++) {
    let bad = false;
    for (let i = 1; i < n; i++) {
      const dt = t[i]! - t[i - 1]!;
      if (dt <= 0) continue;
      if (Math.abs(lean[i]! - lean[i - 1]!) / dt > leanRate * 1.001) {
        bad = true;
        vLim[i] = Math.min(vLim[i]!, v[i]!) * 0.97;
        vLim[i - 1] = Math.min(vLim[i - 1]!, v[i - 1]!) * 0.97;
      }
    }
    if (!bad) break;
    passes();
  }

  return { s, t, v, lean, kappa, time: t[n - 1]!, length: L };
}

/** State at time `time` (clamped), interpolated between samples. */
export function stateAt(r: SimResult, time: number): { s: number; v: number; lean: number; i: number } {
  const n = r.t.length;
  const x = Math.max(0, Math.min(r.time, time));
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (r.t[mid]! <= x) lo = mid;
    else hi = mid - 1;
  }
  if (lo >= n - 1) return { s: r.s[n - 1]!, v: r.v[n - 1]!, lean: r.lean[n - 1]!, i: n - 1 };
  const t0 = r.t[lo]!;
  const t1 = r.t[lo + 1]!;
  const u = t1 > t0 ? (x - t0) / (t1 - t0) : 0;
  const lerp = (a: Float64Array) => a[lo]! + (a[lo + 1]! - a[lo]!) * u;
  return { s: lerp(r.s), v: lerp(r.v), lean: lerp(r.lean), i: lo };
}
