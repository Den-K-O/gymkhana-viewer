import { describe, expect, it } from 'vitest';
import { buildPath } from '../../src/geometry/route';
import { CLUB_SIM, ELITE_SIM, SKILL_PRESETS } from '../../src/model/defaults';
import { FIGURES } from '../../src/model/fixtures/figures';
import { G, simulate, stateAt } from '../../src/sim/speed';
import { track } from '../helpers';

const DEG = Math.PI / 180;
const gp8 = (R: number) => {
  const t = structuredClone(FIGURES.gp8!);
  t.params.turnRadius = R;
  return buildPath(t);
};

describe('speed profile', () => {
  it('S1: on a long arc v = √(g·tan45°·R) = 4.429 m/s and lean = 45°', () => {
    // A full lap around a single cone: a long constant-radius arc.
    const t = track({ cones: { A: [0, 8] }, route: 'A L x4', R: 2 });
    const p = buildPath(t);
    const r = simulate(p, CLUB_SIM);
    const arcV = Math.sqrt(G * 2);
    expect(arcV).toBeCloseTo(4.429, 3);
    const mid = r.s.findIndex((s) => s > p.length / 2);
    expect(r.v[mid]!).toBeCloseTo(arcV, 2);
    expect(Math.abs(r.lean[mid]!) / DEG).toBeCloseTo(45, 1);
    expect(r.lean[mid]!).toBeGreaterThan(0); // left turn leans left
  });

  it('S2: the run starts and ends at rest', () => {
    const r = simulate(gp8(2), CLUB_SIM);
    expect(r.v[0]).toBe(0);
    expect(r.v[r.v.length - 1]).toBe(0);
  });

  it('S3: dv/ds respects accel and brake everywhere', () => {
    for (const sim of [CLUB_SIM, ELITE_SIM]) {
      const r = simulate(gp8(SKILL_PRESETS.advanced), sim);
      for (let i = 1; i < r.v.length; i++) {
        const ds = r.s[i]! - r.s[i - 1]!;
        const dv2 = r.v[i]! ** 2 - r.v[i - 1]! ** 2; // v² changes by at most 2·a·ds
        expect(dv2).toBeLessThanOrEqual(2 * sim.accel * ds + 1e-9);
        expect(-dv2).toBeLessThanOrEqual(2 * sim.brake * ds + 1e-9);
      }
    }
  });

  it('S4 / S7: |dθ/dt| ≤ leanRate everywhere, including line↔arc transitions', () => {
    for (const sim of [CLUB_SIM, ELITE_SIM]) {
      for (const R of [1.5, 2, 3.5]) {
        const r = simulate(gp8(R), sim);
        let worst = 0;
        for (let i = 1; i < r.v.length; i++) {
          const dt = r.t[i]! - r.t[i - 1]!;
          worst = Math.max(worst, Math.abs(r.lean[i]! - r.lean[i - 1]!) / dt);
        }
        expect(worst / DEG).toBeLessThanOrEqual(sim.leanRateDeg * 1.002);
      }
    }
  });

  it('never exceeds the curvature limit or vMax; time is monotonic', () => {
    const r = simulate(gp8(2), CLUB_SIM);
    const aLat = G * Math.tan(CLUB_SIM.maxLeanDeg * DEG);
    for (let i = 0; i < r.v.length; i++) {
      expect(r.v[i]!).toBeLessThanOrEqual(CLUB_SIM.vMax + 1e-9);
      expect(r.v[i]! ** 2 * Math.abs(r.kappa[i]!)).toBeLessThanOrEqual(aLat * (1 + 1e-9));
      if (i) expect(r.t[i]!).toBeGreaterThan(r.t[i - 1]!);
    }
  });

  it('stateAt interpolates and clamps', () => {
    const r = simulate(gp8(2), CLUB_SIM);
    expect(stateAt(r, -1).s).toBe(0);
    expect(stateAt(r, r.time + 5).s).toBeCloseTo(r.length, 9);
    const m = stateAt(r, r.time / 2);
    expect(m.s).toBeGreaterThan(0);
    expect(m.s).toBeLessThan(r.length);
  });

  it('a tighter radius on the same figure is slower per metre but shorter', () => {
    const a = simulate(gp8(1.5), ELITE_SIM);
    const b = simulate(gp8(3.5), ELITE_SIM);
    expect(a.length).toBeLessThan(b.length);
    expect(a.length / a.time).toBeLessThan(b.length / b.time);
  });

  it('S5 (report): GP-8 calibration against the 25.27 s best time', () => {
    const rows: string[] = [];
    for (const [name, sim] of [
      ['Club', CLUB_SIM],
      ['Elite', ELITE_SIM],
    ] as const) {
      for (const R of [SKILL_PRESETS.advanced, SKILL_PRESETS.intermediate]) {
        const r = simulate(gp8(R), sim);
        rows.push(`${name} R=${R}: ${r.time.toFixed(2)} s over ${r.length.toFixed(1)} m (${((r.time / 25.27 - 1) * 100).toFixed(0)}% vs 25.27 s)`);
        expect(Number.isFinite(r.time)).toBe(true);
      }
    }
    console.log(`S5 GP-8 calibration\n  ${rows.join('\n  ')}`);
  });
});
