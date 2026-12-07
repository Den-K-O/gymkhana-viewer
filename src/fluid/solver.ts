/**
 * Fluid line (SPEC §4.7): for fluidity f > 0, minimise
 *
 *   J = (1 − f + ε)·L/L₀ + f·S/S₀,   S = Σ (κ_{e+1} − κ_e)² / h
 *
 * over a curvature spline, subject to
 *  - |κ| ≤ 1/R                                   (κ_e = sin(z_e)/R, no bound handling needed)
 *  - clearance ≥ c from every course cone          (at every node)
 *  - each turn keeps its cone / pivot on the inside (inside the turn's window), and stays
 *    ≥ R from a free pivot
 *  - start: start point, gate axis, κ = 0;  end: finish point, entering against the
 *    finish gate's axis (closed loops: pose continuity instead)
 *
 * Representation: N elements of equal length h (a variable), each a circular arc of
 * constant curvature κ_e, so the result is ordinary line/arc segments and every consumer
 * (drawing, sampling, validation, the sim) works unchanged.
 *
 * Multiple shooting: the elements are split into blocks, one per turn (long ones split
 * further). Each block integrates from its own start pose (a variable) and pose
 * continuity between blocks is an equality constraint. A curvature change then moves only
 * its own block, which keeps the problem well conditioned (single shooting has lever arms
 * the length of the course).
 *
 * Warm start: for f ≤ 0.5 the guidance-field line (guidance.ts) when it succeeds, otherwise
 * the f = 0 path; while the slider moves, the previous solution (continuation in f).
 *
 * Constraints use an augmented Lagrangian around L-BFGS; the gradient of everything is one
 * reverse sweep per block, O(N).
 */
import { finishTerminal, startTerminal } from '../geometry/gate';
import { buildPath } from '../geometry/route';
import { kappaIntegral } from '../geometry/sample';
import type { ArcSeg, IssueCode, LineSeg, Path, ResolvedTurn, Seg } from '../geometry/types';
import { validatePath } from '../geometry/validate';
import { angleOf, wrapPi } from '../geometry/vec';
import type { Track } from '../model/types';
import { guidancePath } from './guidance';
import { lbfgs } from './lbfgs';

export const FLUID_EPS = 0.05;
export const ELEMENT_H = 0.5;
/** Blocks longer than this (metres) are split. */
const MAX_BLOCK = 8;
/** Length scale that turns heading residuals into metres. */
const HEADING_SCALE = 1;
/** Required sin(angle) between heading and the anchor inside a turn window (margin). */
const SIDE_MARGIN = 0.1;
const TWO_PI = Math.PI * 2;

export interface FluidState {
  kappa: Float64Array;
  h: number;
  x0: number;
  y0: number;
  theta0: number;
  closed: boolean;
  /** Element index where each expanded turn's block starts (length = turns + 1, last = N). */
  turnBounds: number[];
}

export interface FluidOptions {
  closed?: boolean;
  /** Previous solution for the same layout and route (continuation in f). */
  warm?: FluidState | null;
  /** 'auto' (default): guidance for f ≤ 0.5, else the f = 0 path. */
  warmFrom?: 'auto' | 'geometric' | 'guidance';
  h0?: number;
  maxOuter?: number;
  maxInner?: number;
  /** Stop when the worst constraint violation (metres) is below this… */
  violTol?: number;
  /** …and the objective changed by less than this fraction over the last outer round. */
  relTol?: number;
  /** Inner (L-BFGS) relative-decrease tolerance. */
  innerFtol?: number;
  /** Testing hook: receives the penalised objective and the start vector before solving. */
  inspect?: (objective: (x: Float64Array, g: Float64Array) => number, x: Float64Array) => void;
}

export interface FluidResult {
  path: Path;
  /** Null when no solve was needed (f = 0, no turns, or an invalid geometric path). */
  state: FluidState | null;
  converged: boolean;
  L: number;
  S: number;
  /** Largest constraint violation, metres. */
  maxViolation: number;
  iterations: number;
  evaluations: number;
  warmStart: 'continuation' | 'guidance' | 'geometric' | 'none';
}

const sinc = (x: number) => (Math.abs(x) < 1e-4 ? 1 - (x * x) / 6 : Math.sin(x) / x);
const dsinc = (x: number) => (Math.abs(x) < 1e-3 ? -x / 3 + (x * x * x) / 30 : (x * Math.cos(x) - Math.sin(x)) / (x * x));

/** Codes produced by validatePath; they are recomputed on the fluid path. */
const VALIDATE_CODES: IssueCode[] = ['CONE_HIT', 'START_KINK', 'START_EXIT', 'FINISH_ENTRY', 'OUT_OF_BOUNDS', 'R_BELOW_BIKE_MIN'];

interface Start {
  kap: Float64Array;
  h: number;
  x0: number;
  y0: number;
  th0: number;
  turnBounds: number[];
}

export function solveFluid(track: Track, f: number, o: FluidOptions = {}): FluidResult {
  const closed = !!o.closed;
  const geo = buildPath(track, { closed });
  const R = track.params.turnRadius;
  if (f <= 0 || geo.turns.length === 0 || geo.issues.some((i) => i.severity === 'error'))
    return { path: geo, state: null, converged: true, L: geo.length, S: 0, maxViolation: 0, iterations: 0, evaluations: 0, warmStart: 'none' };

  const Kmax = 1 / R;
  const c = track.params.coneClearance;
  const h0 = o.h0 ?? ELEMENT_H;
  // Nodes and exact arc midpoints are checked (spacing h/2); the margin covers the dip of the
  // arc between checked points.
  const cEff = c + (h0 * h0) / (32 * c) + 0.002;
  const st = startTerminal(track);
  const finT = finishTerminal(track);
  const fin = finT.point;
  const finHeading = angleOf({ x: -finT.axis.x, y: -finT.axis.y });
  const L0 = geo.length;
  const cones = track.cones.map((k) => ({ x: k.x, y: k.y }));
  const turns = geo.turns;
  const nT = turns.length;
  const clampK = (k: number) => Math.max(-Kmax * (1 - 1e-9), Math.min(Kmax * (1 - 1e-9), k));

  // S₀: curvature change of the f = 0 path discretised at h₀ (normalisation).
  const geoK = kappaIntegral(geo);
  let S0 = 0;
  {
    const Nf = Math.max(8, Math.round(L0 / h0));
    const hf = L0 / Nf;
    let prev = closed ? (geoK(hf) - geoK(0)) / hf : 0;
    const k0 = prev;
    for (let e = closed ? 1 : 0; e < Nf; e++) {
      const k = (geoK((e + 1) * hf) - geoK(e * hf)) / hf;
      S0 += ((k - prev) * (k - prev)) / hf;
      prev = k;
    }
    if (closed) S0 += ((k0 - prev) * (k0 - prev)) / hf;
    S0 = Math.max(S0, 1e-6);
  }

  /** A warm path as N elements, with turn boundaries given as arc length along it. */
  const discretise = (p: Path, boundsS: number[]): Start => {
    const L = p.length;
    const N = Math.max(8, Math.round(L / h0));
    const h = L / N;
    const K = kappaIntegral(p);
    const kap = new Float64Array(N);
    for (let e = 0; e < N; e++) kap[e] = (K((e + 1) * h) - K(e * h)) / h;
    const turnBounds = [0, ...boundsS.map((s) => Math.max(1, Math.min(N - 1, Math.round(s / h)))), N];
    for (let i = 1; i < turnBounds.length - 1; i++) turnBounds[i] = Math.max(turnBounds[i]!, turnBounds[i - 1]! + 1);
    const first = p.segs[0]!;
    const firstDir = first.kind === 'line' ? angleOf(first.dir) : first.a0 + (first.s * Math.PI) / 2;
    if (closed) {
      const a = first.kind === 'line' ? first.a : { x: first.c.x + first.r * Math.cos(first.a0), y: first.c.y + first.r * Math.sin(first.a0) };
      return { kap: kap.map(clampK), h, x0: a.x, y0: a.y, th0: firstDir, turnBounds };
    }
    const th0 = angleOf(st.axis);
    // The warm path may leave the gate at an angle (≤ 30°); blend that turn in over the
    // first elements so the line starts on the axis with κ = 0.
    const delta = wrapPi(firstDir - th0) + kap[0]! * h;
    kap[0] = 0;
    const m = Math.max(1, Math.ceil(Math.abs(delta) / (0.5 * Kmax * h)));
    for (let e = 1; e <= m && e < N; e++) kap[e] = kap[e]! + delta / (m * h);
    return { kap: kap.map(clampK), h, x0: st.point.x, y0: st.point.y, th0, turnBounds };
  };

  /** Turn boundaries on the f = 0 path: midway along the line between consecutive arcs. */
  const geoBounds = (): number[] => {
    const arcS: { a: number; b: number }[] = [];
    let s = 0;
    for (const seg of geo.segs) {
      if (seg.kind === 'arc') arcS[seg.turn] = { a: s, b: s + seg.len };
      s += seg.len;
    }
    const out: number[] = [];
    for (let k = 1; k < nT; k++) out.push((arcS[k - 1]!.b + arcS[k]!.a) / 2);
    return out;
  };

  // ---- Warm start ----------------------------------------------------------------------
  let init: Start;
  let warmStart: FluidResult['warmStart'];
  const prev = o.warm && o.warm.closed === closed && o.warm.turnBounds.length === nT + 1 ? o.warm : null;
  if (prev) {
    init = { kap: Float64Array.from(prev.kappa, clampK), h: prev.h, x0: prev.x0, y0: prev.y0, th0: prev.theta0, turnBounds: prev.turnBounds.slice() };
    warmStart = 'continuation';
  } else {
    const mode = o.warmFrom ?? 'auto';
    let g: ReturnType<typeof guidancePath> | null = null;
    if (!closed && (mode === 'guidance' || (mode === 'auto' && f <= 0.5))) {
      g = guidancePath(track, Math.min(f, 0.5));
      const bad = !g.ok || g.finishError > 0.25 || g.handover.length < nT - 1 || g.path.issues.some((i) => i.code === 'CONE_HIT');
      if (bad) g = null;
    }
    if (g) {
      init = discretise(g.path, g.handover.slice(0, nT - 1));
      warmStart = 'guidance';
    } else {
      init = discretise(geo, geoBounds());
      warmStart = 'geometric';
    }
  }

  const N = init.kap.length;
  if (!closed) init.kap[0] = 0;
  const nc = cones.length;

  // Blocks: one per turn, long ones split into equal parts.
  const blockStart: number[] = [];
  for (let k = 0; k < nT; k++) {
    const a = init.turnBounds[k]!;
    const b = init.turnBounds[k + 1]!;
    const parts = Math.max(1, Math.min(b - a, Math.ceil(((b - a) * init.h) / MAX_BLOCK)));
    for (let q = 0; q < parts; q++) blockStart.push(a + Math.round(((b - a) * q) / parts));
  }
  const B = blockStart.length;
  const blockEnd = (b: number) => (b + 1 < B ? blockStart[b + 1]! : N);

  // Turn windows: the longest run inside the turn's span where κ bends the right way
  // strongly, trimmed by 10 % at each end. Inside it the anchor must stay on the inside
  // (and ≥ R from a free pivot), which pins every turn, lap by lap, to its cone.
  const windows: { turn: ResolvedTurn; i0: number; i1: number }[] = [];
  for (let k = 0; k < nT; k++) {
    const t = turns[k]!;
    const a = init.turnBounds[k]!;
    const b = init.turnBounds[k + 1]!;
    let best: [number, number] | null = null;
    let runA = -1;
    for (let e = a; e <= b; e++) {
      const on = e < b && t.s * init.kap[e]! > 0.3 * Kmax;
      if (on && runA < 0) runA = e;
      if (!on && runA >= 0) {
        if (!best || e - runA > best[1] - best[0]) best = [runA, e];
        runA = -1;
      }
    }
    if (!best) continue;
    const trim = Math.floor((best[1] - best[0]) * 0.1);
    if (best[1] - best[0] - 2 * trim >= 2) windows.push({ turn: t, i0: best[0] + trim, i1: best[1] - trim });
  }

  const winding = (() => {
    let s = 0;
    for (const k of init.kap) s += k;
    return s * init.h;
  })();
  const endTurns = closed ? Math.round(winding / TWO_PI) : 0;
  // Final heading target, unwrapped next to the warm start's final heading.
  const finTarget = finHeading + TWO_PI * Math.round((init.th0 + winding - finHeading) / TWO_PI);

  // ---- Variables -------------------------------------------------------------------------
  const e0 = closed ? 0 : 1; // first free element (κ₀ = 0 on open paths)
  const nk = N - e0;
  const poseB0 = closed ? 0 : 1; // first block whose start pose is a variable
  const iw = nk;
  const ip = nk + 1; // pose variables: 3 per block from poseB0
  const x = new Float64Array(nk + 1 + 3 * (B - poseB0));
  // κ = Kmax·sin(z) has ∂κ/∂z = 0 at the limit, so a start exactly on it (every arc of the
  // f = 0 path) would be stationary there. Start a little inside.
  const zMax = Math.asin(0.95);
  for (let e = e0; e < N; e++) x[e - e0] = Math.max(-zMax, Math.min(zMax, Math.asin(clampK(init.kap[e]!) / Kmax)));
  x[iw] = Math.log(init.h);
  {
    // Initial block poses: integrate the warm start in one go.
    let px = init.x0;
    let py = init.y0;
    let th = init.th0;
    let b = 0;
    for (let e = 0; e < N; e++) {
      if (b < B && e === blockStart[b]) {
        if (b >= poseB0) x.set([px, py, th], ip + 3 * (b - poseB0));
        b++;
      }
      const half = (init.h * init.kap[e]!) / 2;
      const ch = init.h * sinc(half);
      px += ch * Math.cos(th + half);
      py += ch * Math.sin(th + half);
      th += init.h * init.kap[e]!;
    }
  }

  // ---- Augmented Lagrangian state ---------------------------------------------------------
  let mu = 100;
  const lamEq = new Float64Array(3 * B); // continuity b → b+1; finish or closure for the last block
  const lamClr = new Float64Array((2 * N + 1) * Math.max(1, nc)); // nodes 0…N, then midpoints
  const winNodes = windows.reduce((a, w) => a + (w.i1 - w.i0 + 1), 0);
  const lamSide = new Float64Array(Math.max(1, winNodes));
  const lamPiv = new Float64Array(Math.max(1, winNodes));
  let maxLam = 0;

  const K = new Float64Array(N);
  const TH = new Float64Array(N + 1);
  const MID = new Float64Array(N);
  const CH = new Float64Array(N);
  const PX = new Float64Array(N + 1);
  const PY = new Float64Array(N + 1);
  const EX = new Float64Array(B); // block end poses
  const EY = new Float64Array(B);
  const ET = new Float64Array(B);
  const GX = new Float64Array(N + 1);
  const GY = new Float64Array(N + 1);
  const GT = new Float64Array(N + 1);
  const GEX = new Float64Array(B);
  const GEY = new Float64Array(B);
  const GET = new Float64Array(B);
  const GK = new Float64Array(N);
  const CX = Float64Array.from(cones, (p) => p.x);
  const CY = Float64Array.from(cones, (p) => p.y);
  // Clearance check points: nodes 0…N, then element midpoints at N + 1 + e.
  const QX = new Float64Array(2 * N + 1);
  const QY = new Float64Array(2 * N + 1);

  // Dense grid over the cones for the clearance search. Each cell lists every cone within
  // one cell of it (CSR arrays), so a check point costs one lookup.
  let cell = 1;
  let gx0 = 0;
  let gy0 = 0;
  let gnx = 0;
  let gny = 0;
  let cellStart = new Int32Array(1);
  let cellItems = new Int32Array(0);
  const buildGrid = () => {
    cell = cEff + maxLam / mu + 0.05;
    if (!nc) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of cones) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    gx0 = Math.floor(minX / cell) - 1;
    gy0 = Math.floor(minY / cell) - 1;
    gnx = Math.floor(maxX / cell) - gx0 + 2;
    gny = Math.floor(maxY / cell) - gy0 + 2;
    const counts = new Int32Array(gnx * gny + 1);
    const each = (fn: (idx: number, j: number) => void) =>
      cones.forEach((p, j) => {
        const cx = Math.floor(p.x / cell) - gx0;
        const cy = Math.floor(p.y / cell) - gy0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) fn((cx + a) * gny + (cy + b), j);
      });
    each((idx) => counts[idx + 1]!++);
    for (let i = 0; i < gnx * gny; i++) counts[i + 1]! += counts[i]!;
    cellStart = counts.slice();
    cellItems = new Int32Array(counts[gnx * gny]!);
    const fill = counts.slice();
    each((idx, j) => (cellItems[fill[idx]!++] = j));
  };

  const poseOf = (xv: Float64Array, b: number): [number, number, number] => {
    if (b < poseB0) return [init.x0, init.y0, init.th0];
    const i = ip + 3 * (b - poseB0);
    return [xv[i]!, xv[i + 1]!, xv[i + 2]!];
  };

  const unpack = (xv: Float64Array) => {
    for (let e = 0; e < e0; e++) K[e] = 0;
    for (let e = e0; e < N; e++) K[e] = Kmax * Math.sin(xv[e - e0]!);
    const hh = Math.exp(xv[iw]!);
    for (let b = 0; b < B; b++) {
      let [px, py, th] = poseOf(xv, b);
      const end = blockEnd(b);
      for (let e = blockStart[b]!; e < end; e++) {
        PX[e] = px;
        PY[e] = py;
        TH[e] = th;
        const half = (hh * K[e]!) / 2;
        MID[e] = th + half;
        CH[e] = hh * sinc(half);
        const qm = half / 2;
        const cm = (hh / 2) * sinc(qm);
        QX[N + 1 + e] = px + cm * Math.cos(th + qm);
        QY[N + 1 + e] = py + cm * Math.sin(th + qm);
        px += CH[e]! * Math.cos(MID[e]!);
        py += CH[e]! * Math.sin(MID[e]!);
        th += hh * K[e]!;
      }
      EX[b] = px;
      EY[b] = py;
      ET[b] = th;
    }
    PX[N] = EX[B - 1]!;
    PY[N] = EY[B - 1]!;
    TH[N] = ET[B - 1]!;
    QX.set(PX);
    QY.set(PY);
    return hh;
  };

  /** Visit (check point, cone) pairs that may be active. */
  const forNear = (fn: (i: number, j: number, dx: number, dy: number, d: number) => void) => {
    if (!nc) return;
    for (let i = 0; i <= 2 * N; i++) {
      const px = QX[i]!;
      const py = QY[i]!;
      const cx = Math.floor(px / cell) - gx0;
      const cy = Math.floor(py / cell) - gy0;
      if (cx < 0 || cy < 0 || cx >= gnx || cy >= gny) continue;
      const idx = cx * gny + cy;
      for (let q = cellStart[idx]!; q < cellStart[idx + 1]!; q++) {
        const j = cellItems[q]!;
        const dx = px - CX[j]!;
        const dy = py - CY[j]!;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < cell) fn(i, j, dx, dy, d);
      }
    }
  };

  /** Equality residuals of block b's end: continuity, or finish / closure for the last block. */
  const residuals = (b: number, xv: Float64Array): [number, number, number] => {
    if (b < B - 1) {
      const [nx, ny, nt] = poseOf(xv, b + 1);
      return [EX[b]! - nx, EY[b]! - ny, HEADING_SCALE * (ET[b]! - nt)];
    }
    if (closed) {
      const [sx, sy, stt] = poseOf(xv, 0);
      return [EX[b]! - sx, EY[b]! - sy, HEADING_SCALE * (ET[b]! - stt - TWO_PI * endTurns)];
    }
    return [EX[b]! - fin.x, EY[b]! - fin.y, HEADING_SCALE * (ET[b]! - finTarget)];
  };

  /** Side constraint value (≥ 0 when the anchor is on the inside with margin) and its pieces. */
  const sideTerms = (w: (typeof windows)[number], i: number) => {
    const A = w.turn.anchor;
    const dx = A.x - PX[i]!;
    const dy = A.y - PY[i]!;
    const d = Math.max(1e-9, Math.sqrt(dx * dx + dy * dy));
    const ct = Math.cos(TH[i]!);
    const sn = Math.sin(TH[i]!);
    const cr = ct * dy - sn * dx; // heading × (anchor − P)
    return { dx, dy, d, ct, sn, cr, side: (w.turn.s * cr) / d };
  };

  const objective = (xv: Float64Array, g: Float64Array): number => {
    const hh = unpack(xv);
    GX.fill(0);
    GY.fill(0);
    GT.fill(0);
    GEX.fill(0);
    GEY.fill(0);
    GET.fill(0);
    GK.fill(0);
    g.fill(0);
    let gh = 0;

    const wL = (1 - f + FLUID_EPS) / L0;
    const wS = f / S0;
    let S = 0;
    for (let e = 0; e + 1 < N; e++) {
      const dk = K[e + 1]! - K[e]!;
      S += (dk * dk) / hh;
      GK[e + 1] = GK[e + 1]! + (wS * 2 * dk) / hh;
      GK[e] = GK[e]! - (wS * 2 * dk) / hh;
    }
    if (closed) {
      const dk = K[0]! - K[N - 1]!;
      S += (dk * dk) / hh;
      GK[0] = GK[0]! + (wS * 2 * dk) / hh;
      GK[N - 1] = GK[N - 1]! - (wS * 2 * dk) / hh;
    }
    let val = wL * N * hh + wS * S;
    gh += wL * N - (wS * S) / hh;

    // Equalities (AL): λ·r + μ/2·r².
    for (let b = 0; b < B; b++) {
      const r = residuals(b, xv);
      const g0 = lamEq[3 * b]! + mu * r[0];
      const g1 = lamEq[3 * b + 1]! + mu * r[1];
      const g2 = lamEq[3 * b + 2]! + mu * r[2];
      val += lamEq[3 * b]! * r[0] + lamEq[3 * b + 1]! * r[1] + lamEq[3 * b + 2]! * r[2] + (mu / 2) * (r[0] * r[0] + r[1] * r[1] + r[2] * r[2]);
      GEX[b] = GEX[b]! + g0;
      GEY[b] = GEY[b]! + g1;
      GET[b] = GET[b]! + HEADING_SCALE * g2;
      // The other side of the residual: the next block's (or the first block's) start pose.
      const other = b < B - 1 ? b + 1 : closed ? 0 : -1;
      if (other >= poseB0) {
        const base = ip + 3 * (other - poseB0);
        g[base] = g[base]! - g0;
        g[base + 1] = g[base + 1]! - g1;
        g[base + 2] = g[base + 2]! - HEADING_SCALE * g2;
      }
    }

    // Inequalities: ψ = max(0, λ + μ·G)²/(2μ) for G ≤ 0.
    forNear((i, j, dx, dy, d) => {
      const t = lamClr[i * nc + j]! + mu * (cEff - d);
      if (t <= 0) return;
      val += (t * t) / (2 * mu);
      const k = -t / Math.max(d, 1e-9);
      const gx = k * dx;
      const gy = k * dy;
      if (i <= N) {
        GX[i] = GX[i]! + gx;
        GY[i] = GY[i]! + gy;
        return;
      }
      // Midpoint of element e: M = P_e + (h/2)·sinc(q)·u(θ_e + q), q = hκ/4.
      const e = i - N - 1;
      const qm = (hh * K[e]!) / 4;
      const sq = sinc(qm);
      const dq = dsinc(qm);
      const cm = (hh / 2) * sq;
      const ux = Math.cos(TH[e]! + qm);
      const uy = Math.sin(TH[e]! + qm);
      const gu = gx * ux + gy * uy; // gradient along u
      const gp = -gx * uy + gy * ux; // along u⊥
      GX[e] = GX[e]! + gx;
      GY[e] = GY[e]! + gy;
      GT[e] = GT[e]! + cm * gp;
      GK[e] = GK[e]! + (hh / 4) * ((hh / 2) * dq * gu + cm * gp);
      gh += (sq / 2 + (hh / 2) * dq * (K[e]! / 4)) * gu + cm * (K[e]! / 4) * gp;
    });
    let q = 0;
    for (const w of windows) {
      const lam = w.turn.s;
      const pivot = w.turn.mode === 'pivot';
      for (let i = w.i0; i <= w.i1; i++, q++) {
        const { dx, dy, d, ct, sn, cr, side } = sideTerms(w, i);
        // G = margin − λ·cr/d, with (dx, dy) = A − P.
        const t = lamSide[q]! + mu * (SIDE_MARGIN - side);
        if (t > 0) {
          val += (t * t) / (2 * mu);
          // ∂cr/∂Px = sn, ∂cr/∂Py = −ct, ∂d/∂P = −(dx, dy)/d, ∂cr/∂θ = −sn·dy − ct·dx.
          const dGx = -lam * (sn / d + (cr * dx) / (d * d * d));
          const dGy = -lam * (-ct / d + (cr * dy) / (d * d * d));
          const dGt = (-lam * (-sn * dy - ct * dx)) / d;
          GX[i] = GX[i]! + t * dGx;
          GY[i] = GY[i]! + t * dGy;
          GT[i] = GT[i]! + t * dGt;
        }
        if (pivot) {
          const tp = lamPiv[q]! + mu * (R - 1e-3 - d);
          if (tp > 0) {
            val += (tp * tp) / (2 * mu);
            GX[i] = GX[i]! + (tp * dx) / d;
            GY[i] = GY[i]! + (tp * dy) / d;
          }
        }
      }
    }

    // Reverse sweep, block by block.
    for (let b = 0; b < B; b++) {
      const a0 = blockStart[b]!;
      const end = blockEnd(b);
      const last = b === B - 1;
      let ax = GEX[b]! + (last ? GX[N]! : 0);
      let ay = GEY[b]! + (last ? GY[N]! : 0);
      let sumGm = GET[b]! + (last ? GT[N]! : 0); // Σ ∂/∂m_e' (e' > e) + Σ ∂/∂θ_i (i > e)
      for (let e = end - 1; e >= a0; e--) {
        if (e + 1 < end) {
          ax += GX[e + 1]!;
          ay += GY[e + 1]!;
          sumGm += GT[e + 1]!;
        }
        const cm = Math.cos(MID[e]!);
        const sm = Math.sin(MID[e]!);
        const gm = CH[e]! * (-sm * ax + cm * ay);
        const gc = cm * ax + sm * ay;
        const half = (hh * K[e]!) / 2;
        const ds = dsinc(half);
        GK[e] = GK[e]! + gc * hh * ds * (hh / 2) + gm * (hh / 2) + hh * sumGm;
        gh += gc * (sinc(half) + hh * ds * (K[e]! / 2)) + gm * (K[e]! / 2) + K[e]! * sumGm;
        sumGm += gm;
      }
      ax += GX[a0]!;
      ay += GY[a0]!;
      sumGm += GT[a0]!;
      if (b >= poseB0) {
        const base = ip + 3 * (b - poseB0);
        g[base] = g[base]! + ax;
        g[base + 1] = g[base + 1]! + ay;
        g[base + 2] = g[base + 2]! + sumGm;
      }
    }

    for (let e = e0; e < N; e++) g[e - e0] = GK[e]! * Kmax * Math.cos(xv[e - e0]!);
    g[iw] = gh * hh;
    return val;
  };

  if (o.inspect) {
    buildGrid();
    o.inspect(objective, x);
  }

  // ---- Outer loop ----------------------------------------------------------------------
  const maxOuter = o.maxOuter ?? 10;
  const maxInner = o.maxInner ?? 300;
  const ftol = o.innerFtol ?? 1e-8;
  const violTol = o.violTol ?? 1e-3;
  const relTol = o.relTol ?? 1e-3;
  let iterations = 0;
  let evaluations = 0;
  let viol = Infinity;
  let prevViol = Infinity;
  let prevF = Infinity;
  for (let outer = 0; outer < maxOuter; outer++) {
    buildGrid();
    const r = lbfgs(objective, x, { maxIter: maxInner, memory: 12, gtol: 1e-9, ftol });
    iterations += r.iterations;
    evaluations += r.evaluations;

    unpack(x);
    viol = 0;
    for (let b = 0; b < B; b++) {
      const res = residuals(b, x);
      for (let k = 0; k < 3; k++) lamEq[3 * b + k] = lamEq[3 * b + k]! + mu * res[k]!;
      viol = Math.max(viol, Math.hypot(res[0], res[1]), Math.abs(res[2]) / HEADING_SCALE);
    }
    const next = new Float64Array(lamClr.length);
    forNear((i, j, _dx, _dy, d) => {
      next[i * nc + j] = Math.max(0, lamClr[i * nc + j]! + mu * (cEff - d));
      viol = Math.max(viol, c - d);
    });
    lamClr.set(next);
    let q = 0;
    for (const w of windows)
      for (let i = w.i0; i <= w.i1; i++, q++) {
        const { d, side } = sideTerms(w, i);
        lamSide[q] = Math.max(0, lamSide[q]! + mu * (SIDE_MARGIN - side));
        viol = Math.max(viol, -side); // wrong side is a violation; the margin is not
        if (w.turn.mode === 'pivot') {
          lamPiv[q] = Math.max(0, lamPiv[q]! + mu * (R - 1e-3 - d));
          viol = Math.max(viol, R - 2e-3 - d);
        }
      }
    maxLam = 0;
    for (const l of lamClr) maxLam = Math.max(maxLam, l);
    if (viol < violTol && Math.abs(prevF - r.f) <= relTol * Math.max(1, Math.abs(r.f))) break;
    prevF = r.f;
    if (viol > 0.25 * prevViol) mu = Math.min(1e8, mu * 10);
    prevViol = viol;
  }

  // ---- Result: re-integrate in one go so the path is exactly continuous -------------------
  const hh = unpack(x);
  const gx = new Float64Array(N + 1);
  const gy = new Float64Array(N + 1);
  const gt = new Float64Array(N + 1);
  gx[0] = PX[0]!;
  gy[0] = PY[0]!;
  gt[0] = TH[0]!;
  for (let e = 0; e < N; e++) {
    const half = (hh * K[e]!) / 2;
    const ch = hh * sinc(half);
    gx[e + 1] = gx[e]! + ch * Math.cos(gt[e]! + half);
    gy[e + 1] = gy[e]! + ch * Math.sin(gt[e]! + half);
    gt[e + 1] = gt[e]! + hh * K[e]!;
  }
  const state: FluidState = {
    kappa: Float64Array.from(K),
    h: hh,
    x0: gx[0]!,
    y0: gy[0]!,
    theta0: gt[0]!,
    closed,
    turnBounds: init.turnBounds,
  };
  let S = 0;
  for (let e = 0; e + 1 < N; e++) S += (K[e + 1]! - K[e]!) ** 2 / hh;
  if (closed) S += (K[0]! - K[N - 1]!) ** 2 / hh;

  const path = toPath(geo, K, hh, gx, gy, gt, closed, R, init.turnBounds);
  path.issues = geo.issues.filter((i) => !VALIDATE_CODES.includes(i.code));
  validatePath(track, path);
  const converged = viol < 1e-3;
  if (!converged)
    path.issues.push({ code: 'FLUID_NOT_CONVERGED', severity: 'warn', args: { err: viol }, message: `The fluid line did not fully converge (constraint error ${viol.toFixed(3)} m).` });
  return { path, state, converged, L: N * hh, S, maxViolation: Math.max(0, viol), iterations, evaluations, warmStart };
}

/** Elements → merged line/arc segments; arcs are attributed to the turn whose span they are in. */
function toPath(geo: Path, K: Float64Array, h: number, PX: Float64Array, PY: Float64Array, TH: Float64Array, closed: boolean, R: number, turnBounds: number[]): Path {
  const N = K.length;
  const segs: Seg[] = [];
  let turn = 0;
  for (let e = 0; e < N; e++) {
    while (turn + 1 < turnBounds.length - 1 && e >= turnBounds[turn + 1]!) turn++;
    const k = K[e]!;
    const a = { x: PX[e]!, y: PY[e]! };
    const b = { x: PX[e + 1]!, y: PY[e + 1]! };
    const last = segs[segs.length - 1];
    if (Math.abs(k) < 1e-9) {
      if (last?.kind === 'line') {
        last.b = b;
        last.len += h;
      } else segs.push({ kind: 'line', a, b, dir: { x: Math.cos(TH[e]!), y: Math.sin(TH[e]!) }, len: h, valid: true } satisfies LineSeg);
      continue;
    }
    const s = k > 0 ? 1 : -1;
    const r = 1 / Math.abs(k);
    if (last?.kind === 'arc' && Math.abs(1 / last.r - Math.abs(k)) < 1e-9 && last.s === s && last.turn === turn) {
      last.sweep += h * Math.abs(k);
      last.baseSweep = last.sweep;
      last.len += h;
      continue;
    }
    const c = { x: a.x - s * r * Math.sin(TH[e]!), y: a.y + s * r * Math.cos(TH[e]!) };
    const arc: ArcSeg = { kind: 'arc', c, r, s, a0: Math.atan2(a.y - c.y, a.x - c.x), sweep: h * Math.abs(k), baseSweep: h * Math.abs(k), len: h, turn };
    segs.push(arc);
  }
  return { segs, length: N * h, turns: geo.turns, issues: [], closed, r: R };
}
