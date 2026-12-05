import { describe, expect, it } from 'vitest';
import { buildPath } from '../../src/geometry/route';
import { ghostSegs, newErrors, routeCandidate, routeFrom } from '../../src/editor/routeHover';
import { turnLabel } from '../../src/model/routeOps';
import { track } from '../helpers';

const opts = { insertAt: null, pivot: false, flip: false, reach: 3 };

describe('route candidate (click where the bike goes)', () => {
  // Default box4 start: start point (0, −1.5), heading +y; +x is the rider's right.
  const t = track({ cones: { A: [0, 5], B: [0, 15] } });

  it('passing on the right of a cone is a left turn, and vice versa', () => {
    expect(routeCandidate(t, { x: 1, y: 5 }, opts)?.dir).toBe('L');
    expect(routeCandidate(t, { x: -1, y: 5 }, opts)?.dir).toBe('R');
    expect(routeCandidate(t, { x: 1, y: 5 }, { ...opts, flip: true })?.dir).toBe('R');
  });

  it('picks the nearest cone within reach, or nothing', () => {
    expect(routeCandidate(t, { x: 0.5, y: 13 }, opts)?.at).toEqual({ cone: 'B' });
    expect(routeCandidate(t, { x: 6, y: 10 }, opts)).toBeNull();
  });

  it('the side rule uses the approach from the previous anchor', () => {
    const t1 = routeCandidate(t, { x: 1, y: 5 }, opts)!.track; // A L
    expect(routeFrom(t1, 1).from).toEqual({ x: 0, y: 5 });
    // approaching B from A (heading +y): cursor at −x is the rider's left → pass left → R
    const c = routeCandidate(t1, { x: -1, y: 15 }, opts)!;
    expect(c.dir).toBe('R');
    expect(c.track.route.turns.map((x) => turnLabel(c.track, x))).toEqual(['A L', 'B R']);
  });

  it('clicking the previous cone again adds a lap in the same direction', () => {
    const t1 = routeCandidate(t, { x: 1, y: 5 }, opts)!.track;
    const c = routeCandidate(t1, { x: -1, y: 5 }, opts)!;
    expect(c.lap).toBe(true);
    expect(c.index).toBe(0);
    expect(c.track.route.turns).toEqual([{ at: { cone: 'A' }, dir: 'L', extraLaps: 1 }]);
  });

  it('inserting uses the anchor before the insertion point', () => {
    const t2 = track({ cones: { A: [0, 5], B: [0, 15], C: [5, 10] }, route: 'A L, B R' });
    const c = routeCandidate(t2, { x: 6, y: 10 }, { ...opts, insertAt: 1 })!;
    expect(c.index).toBe(1);
    // heading north-east from A, a cursor east of C is on the rider's right → pass right → L
    expect(c.track.route.turns.map((x) => turnLabel(c.track, x))).toEqual(['A L', 'C L', 'B R']);
  });

  it('a pivot turns towards the side it is placed on, with grid snap', () => {
    const c = routeCandidate(t, { x: -2.1, y: 3.2 }, { ...opts, pivot: true, snap: (p) => ({ x: Math.round(p.x), y: Math.round(p.y) }) })!;
    expect(c.newPivot).toBe(true);
    expect(c.anchor).toEqual({ x: -2, y: 3 });
    expect(c.dir).toBe('L');
    expect(c.track.pivots).toEqual([{ id: 'P1', x: -2, y: 3 }]);
    expect(routeCandidate(t, { x: 2, y: 3 }, { ...opts, pivot: true })!.dir).toBe('R');
  });
});

describe('candidate ghost', () => {
  it('appending shows the line in and the arc, then the finish line', () => {
    const t = track({ cones: { A: [0, 8] } });
    const c = routeCandidate(t, { x: 1, y: 8 }, opts)!;
    const p = buildPath(c.track);
    const g = ghostSegs(p, c.index);
    expect(g.main.map((i) => p.segs[i]!.kind)).toEqual(['line', 'arc']);
    expect(g.out).toEqual([p.segs.length - 1]);
  });

  it('reports only errors the candidate adds', () => {
    // B sits right behind A: going straight to B from the start clips A (F1b-style CONE_HIT).
    const t = track({ cones: { A: [0.3, 4], B: [0, 12] } });
    const cur = buildPath(t);
    const c = routeCandidate(t, { x: 1, y: 12 }, opts)!;
    const errs = newErrors(cur, buildPath(c.track));
    expect(errs.map((e) => e.code)).toContain('CONE_HIT');
    expect(newErrors(cur, cur)).toEqual([]);
  });
});

describe('route fade', () => {
  it('the focus turn and its neighbour are solid; older turns fade to a floor', async () => {
    const { fadeBySeg, segTurns } = await import('../../src/editor/layers');
    const { buildPath } = await import('../../src/geometry/route');
    const { FIGURES } = await import('../../src/model/fixtures/figures');
    const p = buildPath(structuredClone(FIGURES.gp8!));
    const last = p.turns.length - 1;
    const o = fadeBySeg(p, last);
    const k = segTurns(p);
    p.segs.forEach((_, i) => {
      if (k[i]! >= last - 1) expect(o[i]).toBe(1);
      else expect(o[i]!).toBeLessThan(1);
      expect(o[i]!).toBeGreaterThanOrEqual(0.15);
    });
    expect(o[0]).toBe(0.15); // the start line, 10 turns back
  });
});

describe('accidental laps', () => {
  const t = () => {
    const tr = track({ cones: { A: [0, 4], B: [0, 7] }, route: 'A L' });
    return tr;
  };
  const opts = { insertAt: null, pivot: false, flip: false, reach: 3, lapReach: 0.8 };
  it('aiming past the last cone picks the next one, not a lap', () => {
    // 1.3 m from A (the last turn) and 1.7 m from B: B wins, because A only counts when on it.
    const c = routeCandidate(t(), { x: -0.5, y: 5.2 }, opts)!;
    expect(c.at).toEqual({ cone: 'B' });
    expect(c.lap).toBe(false);
  });
  it('a click right on the last cone still adds a lap', () => {
    const c = routeCandidate(t(), { x: 0.3, y: 4.2 }, opts)!;
    expect(c.lap).toBe(true);
    expect(c.track.route.turns[0]!.extraLaps).toBe(1);
  });
  it('noLap (just after a click) never adds a lap', () => {
    const c = routeCandidate(t(), { x: 0.3, y: 4.2 }, { ...opts, noLap: true });
    expect(c?.lap ?? false).toBe(false);
  });
});
