import type { Path, Seg } from './types';
import { add, fromAngle, scale, type Vec } from './vec';

export interface PathSample {
  p: Vec;
  /** Travel heading, radians. */
  heading: number;
  /** Signed curvature, 1/m (+ = left/CCW). */
  kappa: number;
  /** Segment index. */
  seg: number;
}

/** Point at distance d (0 ≤ d ≤ seg.len) along one segment. */
export function segPointAt(seg: Seg, d: number): Omit<PathSample, 'seg'> {
  if (seg.kind === 'line') {
    return { p: add(seg.a, scale(seg.dir, d)), heading: Math.atan2(seg.dir.y, seg.dir.x), kappa: 0 };
  }
  const phi = seg.a0 + (seg.s * d) / seg.r;
  return { p: add(seg.c, scale(fromAngle(phi), seg.r)), heading: phi + (seg.s * Math.PI) / 2, kappa: seg.s / seg.r };
}

/** Cumulative start distance of each segment. */
export function segOffsets(path: Path): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const s of path.segs) {
    out.push(acc);
    acc += s.len;
  }
  return out;
}

/** Sample the path at arc length s (clamped). */
export function sampleAt(path: Path, s: number, offsets = segOffsets(path)): PathSample {
  const n = path.segs.length;
  if (n === 0) return { p: { x: 0, y: 0 }, heading: 0, kappa: 0, seg: -1 };
  const clamped = Math.max(0, Math.min(path.length, s));
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (offsets[mid]! <= clamped) lo = mid;
    else hi = mid - 1;
  }
  const seg = path.segs[lo]!;
  return { ...segPointAt(seg, Math.min(seg.len, clamped - offsets[lo]!)), seg: lo };
}

/** Polyline through the path, at most `step` metres between points. Arcs are subdivided; lines keep their ends. */
export function polyline(path: Path, step = 0.1): Vec[] {
  const pts: Vec[] = [];
  for (const seg of path.segs) {
    const k = seg.kind === 'line' ? 1 : Math.max(2, Math.ceil(seg.len / step));
    for (let i = pts.length === 0 ? 0 : 1; i <= k; i++) pts.push(segPointAt(seg, (seg.len * i) / k).p);
  }
  return pts;
}

/** Integral of κ from 0 to s (κ is piecewise constant on the geometric path). */
export function kappaIntegral(path: Path): (s: number) => number {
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
