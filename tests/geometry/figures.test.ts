/** SPEC §9.2: reference course fixtures. */
import { describe, expect, it } from 'vitest';
import { FIGURES, parseRoute } from '../../src/model/fixtures/figures';
import { buildPath } from '../../src/geometry/route';
import { finishTerminal, startTerminal } from '../../src/geometry/gate';
import type { ArcSeg, Path } from '../../src/geometry/types';
import { dist } from '../../src/geometry/vec';
import type { Track } from '../../src/model/types';
import { count, track } from '../helpers';

const close = (a: number, b: number, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

const withParams = (t: Track, p: Partial<Track['params']>): Track => ({ ...t, params: { ...t.params, ...p } });

/** Distance along the path between the midpoints of arcs i and j. */
function arcMidDistance(p: Path, i: number, j: number): number {
  let s = 0;
  let si = 0;
  let sj = 0;
  let k = 0;
  for (const seg of p.segs) {
    if (seg.kind === 'arc') {
      const mid = s + (seg as ArcSeg).r * (seg as ArcSeg).sweep * 0.5;
      if (k === i) si = mid;
      if (k === j) sj = mid;
      k++;
    }
    s += seg.len;
  }
  return sj - si;
}

describe('F1 GP-8', () => {
  const gp8 = FIGURES.gp8!;

  it('graze mode (default) at R = 2: no issues, steady lap = G14 value', () => {
    const p = buildPath(withParams(gp8, { turnRadius: 2, bikeMinRadius: 0 }));
    expect(p.issues).toEqual([]);
    close(arcMidDistance(p, 4, 6), 32.7346, 1e-3);
  });

  it('cone mode at R = 2: steady lap = G2 value 37.9124', () => {
    const p = buildPath(withParams(gp8, { turnRadius: 2, defaultCentre: 'cone' }));
    expect(count(p, 'NO_TANGENT')).toBe(0);
    close(arcMidDistance(p, 4, 6), 37.9124, 1e-3);
  });

  it('starts in the S lane, finishes in the G lane', () => {
    close(startTerminal(gp8).point.x, 0.5);
    close(finishTerminal(gp8).point.x, -0.5);
  });

  it('F1b skipping A at the start hits cone A (0.545 m < 0.6 m)', () => {
    const t = track({ cones: { A: [0, 3], B: [0, 15] }, route: 'B R', start: { width: 2, depth: 3 } });
    const p = buildPath(t);
    const hit = p.issues.find((i) => i.code === 'CONE_HIT' && i.coneId === 'A');
    expect(hit).toBeDefined();
    expect(hit!.message).toContain('0.55');
  });
});

describe('F2 Umigame layout', () => {
  const u = FIGURES.umigame!;
  const pos = (id: string) => u.cones.find((c) => c.id === id)!;
  it('setup distances', () => {
    close(dist(pos('A'), pos('B')), Math.hypot(3.5, 6));
    close(dist(pos('A'), pos('B')), 6.946, 1e-3);
    close(dist(pos('B'), pos('C')), 7);
    close(dist(pos('A'), pos('D')), 12);
  });
  it('fits the International GP size limit', () => {
    expect(count(buildPath(u), 'OUT_OF_BOUNDS')).toBe(0);
  });
});

describe('F5 Shiso slalom (panel 1)', () => {
  // Slalom up the column into a finish gate placed beyond D, facing the course.
  const base = withParams(FIGURES.shiso!, { bikeMinRadius: 0 });
  const up: Track = { ...base, finish: { ...base.start, type: 'box4', depth: 3, y: 20, rotation: -Math.PI / 2 }, route: { turns: [] } };
  up.route.turns = [
    { at: { cone: 'A' }, dir: 'L', extraLaps: 0 },
    { at: { cone: 'B' }, dir: 'R', extraLaps: 0 },
    { at: { cone: 'C' }, dir: 'L', extraLaps: 0 },
    { at: { cone: 'D' }, dir: 'R', extraLaps: 0 },
  ];
  const noTan = (R: number, mode: 'cone' | 'graze') => count(buildPath(withParams(up, { turnRadius: R, defaultCentre: mode })), 'NO_TANGENT');
  it('cone mode: valid at 1.5 and 2.0, impossible at 2.1', () => {
    expect(noTan(1.5, 'cone')).toBe(0);
    expect(noTan(2.0, 'cone')).toBe(0);
    expect(noTan(2.1, 'cone')).toBeGreaterThan(0);
  });
  it('graze mode: valid at 2.0 and 3.0', () => {
    for (const R of [2.0, 3.0]) {
      const p = buildPath(withParams(up, { turnRadius: R, defaultCentre: 'graze' }));
      expect(count(p, 'NO_TANGENT'), `R=${R}`).toBe(0);
      expect(count(p, 'GRAZE_FALLBACK'), `R=${R}`).toBe(0);
    }
  });
});

describe('F6 TUNA layout', () => {
  const t = FIGURES.tuna!;
  it('B→C is exactly 5 m and the lanes are 1 m apart', () => {
    const B = t.cones.find((c) => c.id === 'B')!;
    const C = t.cones.find((c) => c.id === 'C')!;
    close(dist(B, C), 5);
    close(startTerminal(t).point.x, 0.5);
    close(startTerminal(t).point.y, -2.5);
    close(finishTerminal(t).point.x, -0.5);
  });
});

describe('G18 convergence on fixture routes', () => {
  it('every routed fixture converges in graze mode', () => {
    for (const fig of Object.values(FIGURES)) {
      if (!fig.route.turns.length) continue;
      // Routes with pinned centres are tuned for their own R.
      const pinned = fig.route.turns.some((t) => t.offsetAngle !== undefined);
      for (const R of pinned ? [fig.params.turnRadius] : [1.5, 2, 3]) {
        const p = buildPath(withParams(fig, { turnRadius: R, defaultCentre: 'graze' }));
        expect(count(p, 'GRAZE_FALLBACK'), `${fig.name} R=${R}`).toBe(0);
      }
    }
  });
});

describe('repeat blocks', () => {
  it('GP-8 as A L + repeat(B R, A L)×5 equals the explicit route', () => {
    const gp8 = FIGURES.gp8!;
    const compact: Track = {
      ...gp8,
      route: {
        turns: [
          { at: { cone: 'A' }, dir: 'L', extraLaps: 0 },
          { at: { cone: 'B' }, dir: 'R', extraLaps: 0 },
          { at: { cone: 'A' }, dir: 'L', extraLaps: 0 },
        ],
        repeats: [{ from: 1, to: 2, times: 5 }],
      },
    };
    close(buildPath(compact).length, buildPath(gp8).length, 1e-9);
  });
});

describe('graze slalom with the finish behind (Shiso)', () => {
  it('slalom cones graze on alternating sides and the U-turn back grazes too', () => {
    const t = structuredClone(FIGURES.shiso!);
    t.route.turns = parseRoute('A L, B R, C L, D R');
    const p = buildPath(t);
    const [a, b, c, d] = p.turns;
    for (const [turn, side] of [[a, -1], [b, 1], [c, -1]] as const) {
      expect(turn!.mode).toBe('graze');
      expect(Math.sign(turn!.centre.x)).toBe(side); // centre on the inside, alternating
      expect(Math.abs(turn!.centre.x)).toBeGreaterThan(1.3);
    }
    // The apex rule fails for the U-turn; it grazes at the shortest valid direction.
    expect(d!.mode).toBe('graze');
    expect(p.issues.filter((i) => i.severity !== 'info').map((i) => i.code)).toEqual([]);
    const cone = buildPath({ ...t, params: { ...t.params, defaultCentre: 'cone' } });
    expect(p.length).toBeLessThan(cone.length);
  });
});
