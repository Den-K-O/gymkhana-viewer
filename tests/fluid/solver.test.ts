/** SPEC §9: fluid-line solver (FL1–FL8) and the gradient used by L-BFGS. */
import { describe, expect, it } from 'vitest';
import { solveFluid, type FluidResult, type FluidState } from '../../src/fluid/solver';
import { buildPath } from '../../src/geometry/route';
import { polyline } from '../../src/geometry/sample';
import type { Path } from '../../src/geometry/types';
import { FIGURES, parseRoute } from '../../src/model/fixtures/figures';
import { addPivot } from '../../src/model/routeOps';
import type { Track } from '../../src/model/types';
import { innerLineLengths, track } from '../helpers';

const gp8 = () => structuredClone(FIGURES.gp8!);
const rotation = () => {
  const t = structuredClone(FIGURES.rotation!);
  t.route.turns = parseRoute('A L x2, B R x2, A L');
  return t;
};
const slalom = () => {
  const t = structuredClone(FIGURES.shiso!);
  t.finish = { ...t.start, type: 'box4', depth: 3, y: 20, rotation: -Math.PI / 2 };
  t.route.turns = parseRoute('A L, B R, C L, D R');
  return t;
};
/** GP-8 with a stray cone right on the crossing line. */
const obstacle = () => {
  const t = gp8();
  t.cones.push({ id: 'X', x: 0.3, y: 9, label: 'X' });
  return t;
};
const pivot = () => {
  let t: Track = structuredClone(FIGURES.rotation!);
  t = addPivot(t, 3, 9).track;
  t.route.turns = parseRoute('A L, P1 R, B L');
  return t;
};
const loop8 = () => track({ cones: { A: [0, 0], B: [0, 12] }, route: 'A L, B R' });

const BAD = ['CONE_HIT', 'START_KINK', 'START_EXIT', 'FINISH_ENTRY', 'OUT_OF_BOUNDS', 'FLUID_NOT_CONVERGED'];

function hausdorff(a: Path, b: Path): number {
  const pa = polyline(a, 0.25);
  const pb = polyline(b, 0.25);
  const one = (P: typeof pa, Q: typeof pa) => Math.max(...P.map((p) => Math.min(...Q.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))));
  return Math.max(one(pa, pb), one(pb, pa));
}

/** Central differences on a sample of coordinates at a perturbed start vector. */
function gradientError(t: Track, f: number, closed = false): number {
  let rel = NaN;
  solveFluid(t, f, {
    closed,
    maxOuter: 0,
    inspect: (obj, x0) => {
      const x = Float64Array.from(x0);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
      for (let i = 0; i < x.length; i++) x[i] = x[i]! + 0.02 * rnd();
      const n = x.length;
      const g = new Float64Array(n);
      const tmp = new Float64Array(n);
      obj(x, g);
      let worst = 0;
      let scale = 0;
      const idx = new Set<number>([n - 1]);
      for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 120))) idx.add(i);
      for (const i of idx) {
        const e = 1e-6;
        const xp = Float64Array.from(x);
        const xm = Float64Array.from(x);
        xp[i] = xp[i]! + e;
        xm[i] = xm[i]! - e;
        const fd = (obj(xp, tmp) - obj(xm, tmp)) / (2 * e);
        worst = Math.max(worst, Math.abs(fd - g[i]!));
        scale = Math.max(scale, Math.abs(g[i]!));
      }
      rel = worst / scale;
    },
  });
  return rel;
}

describe('fluid solver', { timeout: 60_000 }, () => {
  it('gradient matches central differences (nodes, midpoints, blocks, windows, pivots)', () => {
    expect(gradientError(gp8(), 0.5)).toBeLessThan(1e-6);
    expect(gradientError(obstacle(), 0.5)).toBeLessThan(1e-6);
    expect(gradientError(rotation(), 1)).toBeLessThan(1e-6);
    expect(gradientError(loop8(), 0.7, true)).toBeLessThan(1e-6);
    expect(gradientError(pivot(), 0.5)).toBeLessThan(1e-6);
  });

  it('FL1: f = 0 returns the analytic path itself', () => {
    const t = gp8();
    const r = solveFluid(t, 0);
    expect(r.state).toBeNull();
    expect(r.path).toEqual(buildPath(t));
  });

  it('FL2: f = 0.01 stays within 3 % of the apex-rule length', () => {
    for (const t of [gp8(), rotation()]) {
      const geo = buildPath(t).length;
      const r = solveFluid(t, 0.01);
      expect(r.L / geo).toBeLessThan(1.03);
      expect(r.L / geo).toBeGreaterThan(0.97);
    }
  });

  it('FL3: f = 1 shortens the straights between turns and κ changes gradually', () => {
    // ∫κ'² does not penalise a straight (κ = κ' = 0), so straights may remain; they must be
    // much shorter than the tangent lines of the f = 0 path.
    for (const t of [gp8(), rotation()]) {
      const geoLine = Math.max(...innerLineLengths(buildPath(t)));
      const r = solveFluid(t, 1);
      const { kappa, h, turnBounds } = r.state!;
      const Kmax = 1 / t.params.turnRadius;
      let run = 0;
      let longest = 0;
      let maxDk = 0;
      // Between the first and the last turn (the start and finish lines are straight by design).
      for (let e = turnBounds[1]!; e < turnBounds[turnBounds.length - 2]!; e++) {
        run = Math.abs(kappa[e]!) < 0.02 ? run + h : 0;
        longest = Math.max(longest, run);
        maxDk = Math.max(maxDk, Math.abs(kappa[e]! - kappa[e - 1]!));
      }
      expect(longest).toBeLessThan(0.5 * geoLine);
      expect(maxDk).toBeLessThan(0.5 * Kmax);
    }
  });

  it('FL4: constraints hold for every layout and fluidity', () => {
    for (const make of [gp8, slalom, rotation, obstacle, pivot]) {
      const t = make();
      const R = t.params.turnRadius;
      for (const f of [0.1, 0.5, 1]) {
        const r = solveFluid(t, f);
        const bad = r.path.issues.filter((i) => BAD.includes(i.code)).map((i) => i.code);
        expect(bad, `${t.name} f=${f}`).toEqual([]);
        expect(r.maxViolation).toBeLessThan(2e-3);
        for (const s of r.path.segs) if (s.kind === 'arc') expect(s.r).toBeGreaterThan(R - 1e-6);
      }
    }
  });

  it('FL5 + FL7: a slider sweep with continuation is monotone and never jumps', () => {
    const t = gp8();
    let warm: FluidState | null = null;
    let prev: FluidResult | null = null;
    for (let i = 1; i <= 10; i++) {
      const r = solveFluid(t, i / 10, { warm });
      expect(r.warmStart).toBe(prev ? 'continuation' : 'guidance');
      if (prev) {
        expect(r.L).toBeGreaterThan(prev.L - 0.3); // L non-decreasing (solver tolerance)
        expect(r.S).toBeLessThan(prev.S * 1.05); // S non-increasing
        expect(hausdorff(prev.path, r.path)).toBeLessThan(0.5);
      }
      warm = r.state;
      prev = r;
    }
  });

  it('FL6: a closed figure-eight at f = 1 is mirror-symmetric about the bisector', () => {
    // L around A and R around B: the reflection in y = 6 swaps the loops (and their sense).
    const r = solveFluid(loop8(), 1, { closed: true });
    const pts = polyline(r.path, 0.1);
    let worst = 0;
    for (const p of pts) {
      const q = { x: p.x, y: 12 - p.y };
      worst = Math.max(worst, Math.min(...pts.map((s) => Math.hypot(s.x - q.x, s.y - q.y))));
    }
    // The f = 1 objective is very flat (loop size trades a little length for a little
    // smoothness), so the solver's stopping tolerance shows up as a few centimetres.
    expect(worst).toBeLessThan(0.1);
  });

  it('FL8 (report): solve times', () => {
    const rows: string[] = [];
    for (const make of [gp8, slalom, rotation]) {
      const t = make();
      for (const f of [0.5, 1]) {
        const t0 = performance.now();
        const r = solveFluid(t, f);
        rows.push(`${t.name} f=${f}: ${(performance.now() - t0).toFixed(0)} ms, ${r.iterations} it, warm=${r.warmStart}`);
      }
    }
    console.log('FL8\n  ' + rows.join('\n  '));
  });
});
