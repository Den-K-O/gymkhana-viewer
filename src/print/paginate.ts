/**
 * Panel splitting for print (SPEC §7.1).
 *
 * Break candidates sit between consecutive turns: the midpoint of the straight on the
 * f = 0 path, or the turn boundary on a fluid path (which has no straights). A panel is
 * a run of turns; its readability cost counts self-crossings (plus revisited cones) and
 * overdraw (length running within 0.6 m of an earlier, non-adjacent part of the panel).
 *
 * Auto mode: a greedy pass finds the panel count, then a DP over the candidates
 * minimises the worst panel cost for that count. Manual breaks (route.printSplits, as
 * source-turn indices "break before turn k") replace the automatic ones.
 */
import { sampleAt, segOffsets } from '../geometry/sample';
import type { Path } from '../geometry/types';
import type { Vec } from '../geometry/vec';
import type { Track } from '../model/types';

export interface BreakPoint {
  /** Expanded turn index that starts after the break (1 … turns − 1). */
  k: number;
  /** Source turn index (route.turns) of that turn. */
  src: number;
  /** Arc length of the break on the path. */
  s: number;
}

export interface PanelCost {
  crossings: number;
  overdraw: number;
  revisits: number;
}

export interface Panel {
  /** Expanded turns [k0, k1). */
  k0: number;
  k1: number;
  /** Arc length range on the path. */
  s0: number;
  s1: number;
  cost: PanelCost;
}

export interface SplitLimits {
  crossings: number;
  overdraw: number;
}

export const DEFAULT_LIMITS: SplitLimits = { crossings: 3, overdraw: 4 };
const SAMPLE = 0.2;
const NEAR = 0.6;
/** |cos| between directions above which two passes run alongside each other. */
const PARALLEL = 0.85;
/** |cos| below which an intersection counts as a crossing (> 20°). */
const CROSS_COS = Math.cos((20 * Math.PI) / 180);
/** Points closer than this along the path are neighbours, not overdraw. */
const ADJACENT = 2;

/** Break candidates between consecutive (expanded) turns. */
export function breakCandidates(path: Path): BreakPoint[] {
  const off = segOffsets(path);
  const first: number[] = [];
  const last: number[] = [];
  path.segs.forEach((seg, i) => {
    if (seg.kind !== 'arc') return;
    if (first[seg.turn] === undefined) first[seg.turn] = off[i]!;
    last[seg.turn] = off[i]! + seg.len;
  });
  const out: BreakPoint[] = [];
  for (let k = 1; k < path.turns.length; k++) {
    const a = last[k - 1];
    const b = first[k];
    if (a === undefined || b === undefined) continue;
    out.push({ k, src: path.turns[k]!.src, s: (a + b) / 2 });
  }
  return out;
}

/** Sample points, each with the multi-lap turn it lies on (−1 if none). */
function samples(path: Path, s0: number, s1: number, off: number[]): { pts: Vec[]; lapTurn: Int32Array } {
  const n = Math.max(1, Math.ceil((s1 - s0) / SAMPLE));
  const pts: Vec[] = [];
  const lapTurn = new Int32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const smp = sampleAt(path, s0 + ((s1 - s0) * i) / n, off);
    pts.push(smp.p);
    const seg = path.segs[smp.seg];
    lapTurn[i] = seg?.kind === 'arc' && (path.turns[seg.turn]?.extraLaps ?? 0) > 0 ? seg.turn : -1;
  }
  return { pts, lapTurn };
}

const cross = (o: Vec, a: Vec, b: Vec) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
function segmentsCross(p: Vec, q: Vec, r: Vec, s: Vec): boolean {
  const d1 = cross(r, s, p);
  const d2 = cross(r, s, q);
  const d3 = cross(p, q, r);
  const d4 = cross(p, q, s);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Readability cost of the path between s0 and s1 covering expanded turns [k0, k1). */
export function panelCost(path: Path, s0: number, s1: number, k0: number, k1: number, off = segOffsets(path)): PanelCost {
  const { pts, lapTurn } = samples(path, s0, s1, off);
  const n = pts.length;
  const step = (s1 - s0) / Math.max(1, n - 1);
  const gap = Math.max(2, Math.ceil(ADJACENT / Math.max(step, 1e-9)));
  // Grid of sample indices for the neighbour searches.
  const cell = 1;
  const grid = new Map<string, number[]>();
  const key = (x: number, y: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  pts.forEach((p, i) => {
    const k = key(p.x, p.y);
    const l = grid.get(k);
    if (l) l.push(i);
    else grid.set(k, [i]);
  });
  const near = (p: Vec, fn: (j: number) => void) => {
    const cx = Math.floor(p.x / cell);
    const cy = Math.floor(p.y / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) grid.get(`${cx + a},${cy + b}`)?.forEach(fn);
  };

  // Unit directions of the sample segments.
  const ux = new Float64Array(n);
  const uy = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.min(i, n - 2)]!;
    const b = pts[Math.min(i + 1, n - 1)]!;
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    ux[i] = (b.x - a.x) / d;
    uy[i] = (b.y - a.y) / d;
  }
  let crossings = 0;
  let overdraw = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    let over = false;
    near(p, (j) => {
      if (j >= i - gap) return;
      const cos = Math.abs(ux[i]! * ux[j]! + uy[i]! * uy[j]!);
      // Overdraw: running alongside an earlier pass (a crossing is not overdraw).
      // Laps of one turn are drawn as a spiral, so they do not overdraw each other.
      const sameLaps = lapTurn[i]! >= 0 && lapTurn[i] === lapTurn[j];
      if (!over && !sameLaps && cos > PARALLEL && Math.hypot(pts[j]!.x - p.x, pts[j]!.y - p.y) < NEAR) over = true;
      // Crossings between segment (i, i+1) and an earlier one, at a real angle (laps on the
      // same circle cross numerically at grazing angles; those count as overdraw).
      if (i + 1 < n && j + 1 < i && cos < CROSS_COS && segmentsCross(p, pts[i + 1]!, pts[j]!, pts[j + 1]!)) crossings++;
    });
    if (over) overdraw += step;
  }
  const seen = new Set<string>();
  let revisits = 0;
  for (let k = k0; k < k1; k++) {
    const at = path.turns[k]?.at;
    const id = at ? ('cone' in at ? `c:${at.cone}` : `p:${at.pivot}`) : '';
    if (seen.has(id)) revisits++;
    seen.add(id);
  }
  return { crossings, overdraw, revisits };
}

/** Scalar badness: ≤ 1 means within the limits. */
export const badness = (c: PanelCost, lim = DEFAULT_LIMITS) => Math.max((c.crossings + c.revisits) / lim.crossings, c.overdraw / lim.overdraw);

/** Split the route into panels. */
export function paginate(track: Track, path: Path, lim = DEFAULT_LIMITS): Panel[] {
  const nT = path.turns.length;
  if (nT === 0 || path.length === 0) return [{ k0: 0, k1: nT, s0: 0, s1: path.length, cost: { crossings: 0, overdraw: 0, revisits: 0 } }];
  const off = segOffsets(path);
  const cands = breakCandidates(path);
  // Boundaries: 0, candidate s…, L, with the turn index each starts.
  const S = [0, ...cands.map((c) => c.s), path.length];
  const K = [0, ...cands.map((c) => c.k), nT];
  const memo = new Map<number, number>();
  const costOf = (i: number, j: number) => panelCost(path, S[i]!, S[j]!, K[i]!, K[j]!, off);
  const bad = (i: number, j: number) => {
    const key = i * 4096 + j;
    let v = memo.get(key);
    if (v === undefined) memo.set(key, (v = badness(costOf(i, j), lim)));
    return v;
  };
  const toPanels = (bounds: number[]): Panel[] =>
    bounds.slice(0, -1).map((i, q) => {
      const j = bounds[q + 1]!;
      return { k0: K[i]!, k1: K[j]!, s0: S[i]!, s1: S[j]!, cost: costOf(i, j) };
    });

  const manual = track.route.printSplits ?? [];
  if (manual.length) {
    const idx = new Set<number>();
    for (const src of manual) {
      const c = cands.findIndex((b) => b.src === src);
      if (c >= 0) idx.add(c + 1);
    }
    return toPanels([0, ...[...idx].sort((a, b) => a - b), S.length - 1]);
  }

  // Greedy: extend each panel while it stays within the limits.
  const M = S.length - 1;
  let count = 0;
  for (let i = 0; i < M; ) {
    let j = i + 1;
    while (j < M && bad(i, j + 1) <= 1) j++;
    count++;
    i = j;
  }
  // Balance: choose count − 1 breaks minimising the worst panel.
  const INF = Infinity;
  const best: number[][] = Array.from({ length: count + 1 }, () => new Array<number>(M + 1).fill(INF));
  const from: number[][] = Array.from({ length: count + 1 }, () => new Array<number>(M + 1).fill(-1));
  best[0]![0] = 0;
  for (let p = 1; p <= count; p++)
    for (let j = 1; j <= M; j++)
      for (let i = p - 1; i < j; i++) {
        const prev = best[p - 1]![i]!;
        if (prev === INF) continue;
        const v = Math.max(prev, bad(i, j));
        if (v < best[p]![j]! - 1e-12) {
          best[p]![j] = v;
          from[p]![j] = i;
        }
      }
  const bounds = [M];
  for (let p = count, j = M; p > 0; p--) {
    j = from[p]![j]!;
    bounds.unshift(j);
  }
  return toPanels(bounds);
}
