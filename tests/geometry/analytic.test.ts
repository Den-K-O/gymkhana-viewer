/** SPEC §9.1: geometry unit tests with closed-form expectations. */
import { describe, expect, it } from 'vitest';
import { buildPath, expandTurns } from '../../src/geometry/route';
import { sideFromClick } from '../../src/geometry/side';
import { segPointAt } from '../../src/geometry/sample';
import { distPointPathSeg } from '../../src/geometry/validate';
import { dist } from '../../src/geometry/vec';
import { arcs, count, innerLineLengths, track } from '../helpers';

const TAU = Math.PI * 2;
const close = (a: number, b: number, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe('cone-centred mode (G1–G12)', () => {
  it('G1 external tangent: oval lap 2·12 + 2π·2', () => {
    const p = buildPath(track({ cones: { A: [0, 0], B: [0, 12] }, route: 'A L, B L' }), { closed: true });
    close(p.length, 24 + TAU * 2);
    p.segs.filter((s) => s.kind === 'line').forEach((s) => close(s.len, 12));
    expect(p.issues).toEqual([]);
  });

  it('G2 internal tangent: figure-eight lap 37.911', () => {
    const p = buildPath(track({ cones: { A: [0, 0], B: [0, 12] }, route: 'A L, B R' }), { closed: true });
    p.segs.filter((s) => s.kind === 'line').forEach((s) => close(s.len, Math.sqrt(144 - 16)));
    arcs(p).forEach((a) => close(a.sweep, Math.PI + 2 * Math.asin(4 / 12)));
    close(p.length, 2 * Math.sqrt(128) + 2 * 2 * (Math.PI + 2 * Math.asin(1 / 3)));
    close(p.length, 37.9124, 1e-4);
  });

  it('G3 degenerate internal tangent (D = 2R) has zero length, no NaN', () => {
    const p = buildPath(track({ cones: { A: [0, 0], B: [0, 4] }, route: 'A L, B R' }), { closed: true });
    expect(count(p, 'NO_TANGENT')).toBe(0);
    expect(Number.isFinite(p.length)).toBe(true);
    p.segs.filter((s) => s.kind === 'line').forEach((s) => close(s.len, 0));
  });

  it('G4 impossible internal tangent (D < 2R) is flagged, the rest still computes', () => {
    const p = buildPath(track({ cones: { A: [0, 0], B: [0, 3] }, route: 'A L, B R' }), { closed: true });
    expect(count(p, 'NO_TANGENT')).toBe(2);
    expect(Number.isFinite(p.length)).toBe(true);
  });

  const slalom = { A: [0, 5], B: [0, 10], C: [0, 15], D: [0, 20], E: [0, 25] } as Record<string, [number, number]>;
  const slalomRoute = 'A L, B R, C L, D R, E L';

  it('G5 slalom: middle sweep 2·asin(0.8), tangent length 3', () => {
    const p = buildPath(track({ cones: slalom, route: slalomRoute }));
    const a = arcs(p);
    for (const k of [1, 2, 3]) close(a[k]!.sweep, 2 * Math.asin(0.8));
    close(2 * Math.asin(0.8), 1.8546, 1e-4);
    innerLineLengths(p).forEach((l) => close(l, 3));
  });

  it('G6 slalom at R = 2.5 grazes: zero-length tangents, valid', () => {
    const p = buildPath(track({ cones: slalom, route: slalomRoute, R: 2.5 }));
    expect(count(p, 'NO_TANGENT')).toBe(0);
    innerLineLengths(p).forEach((l) => close(l, 0));
  });

  it('G7 slalom at R = 3 is impossible ×4', () => {
    const p = buildPath(track({ cones: slalom, route: slalomRoute, R: 3 }));
    expect(count(p, 'NO_TANGENT')).toBe(4);
  });

  it('G8 extra laps add exactly 2·2πR', () => {
    const base = buildPath(track({ cones: { A: [0, 6] }, route: 'A L' }));
    const laps = buildPath(track({ cones: { A: [0, 6] }, route: 'A L x3' }));
    close(laps.length - base.length, 2 * TAU * 2);
  });

  it('G9 the same cone twice in a row merges into one turn with an extra lap', () => {
    const t = track({ cones: { A: [0, 6] }, route: 'A L, A L' });
    const turns = expandTurns(t, []);
    expect(turns).toHaveLength(1);
    expect(turns[0]!.extraLaps).toBe(1);
  });

  it('G10 start point inside the first circle', () => {
    const p = buildPath(track({ cones: { A: [0, -0.5] }, route: 'A L' }));
    expect(count(p, 'START_INSIDE_CIRCLE')).toBe(1);
  });

  it('G11 sweep ε: equal in/out directions give 0, not 2π', () => {
    const p = buildPath(track({ cones: { A: [0, 5], B: [0, 10], C: [0, 15] }, route: 'A L, B L, C L' }));
    expect(arcs(p)[1]!.sweep).toBeLessThan(1e-6);
  });

  it('G12 side from click: click right of the cone → L', () => {
    expect(sideFromClick({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 0.5, y: 10 })).toBe('L');
    expect(sideFromClick({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: -0.5, y: 10 })).toBe('R');
  });
});

describe('graze mode (G13–G19)', () => {
  it('G13 graze oval: centres (0,1.4)/(0,10.6), lap 30.966', () => {
    const p = buildPath(track({ cones: { A: [0, 0], B: [0, 12] }, route: 'A L, B L', centre: 'graze' }), { closed: true });
    close(p.turns[0]!.centre.x, 0);
    close(p.turns[0]!.centre.y, 1.4);
    close(p.turns[1]!.centre.y, 10.6);
    close(p.length, 2 * 9.2 + TAU * 2);
    close(p.turns[0]!.touch!.y, -0.6);
    close(p.turns[1]!.touch!.y, 12.6);
  });

  it('G14 graze figure-eight: tangent 8.285, sweep 4.0412, lap 32.735', () => {
    const p = buildPath(track({ cones: { A: [0, 0], B: [0, 12] }, route: 'A L, B R', centre: 'graze' }), { closed: true });
    p.segs.filter((s) => s.kind === 'line').forEach((s) => close(s.len, Math.sqrt(9.2 ** 2 - 16)));
    arcs(p).forEach((a) => close(a.sweep, Math.PI + 2 * Math.asin(4 / 9.2)));
    close(p.length, 32.7346, 1e-3);
  });

  it('G15 apex property: the cone is exactly c from the path, at the arc midpoint', () => {
    const t = track({ cones: { A: [0, 3], B: [0, 15] }, route: 'A L, B R, A L, B R, A L', centre: 'graze' });
    const p = buildPath(t);
    for (const a of arcs(p)) {
      const turn = p.turns[a.turn]!;
      close(distPointPathSeg(turn.anchor, a), 0.6);
      const mid = segPointAt({ ...a, len: a.r * a.baseSweep }, (a.r * a.baseSweep) / 2).p;
      close(dist(mid, turn.touch!), 0, 1e-6);
    }
  });

  it('G16 graze slalom at 4 m spacing tolerates R = 3, not R = 4; cone mode fails at 2.1', () => {
    const cones: Record<string, [number, number]> = {};
    const ids = 'ABCDEFGHI'.split('');
    ids.forEach((id, i) => (cones[id] = [0, 6 + 4 * i]));
    const route = ids.map((id, i) => `${id} ${i % 2 ? 'R' : 'L'}`).join(', ');
    // Finish in a gate beyond the last cone, facing the course, so the slalom runs straight through.
    const finish = { x: 0, y: 6 + 4 * 9 + 2, rotation: -Math.PI / 2 };
    const run = (R: number, centre: 'graze' | 'cone') => buildPath(track({ cones, route, centre, R, finish }));
    for (const R of [2, 2.5, 3]) {
      const p = run(R, 'graze');
      expect(count(p, 'NO_TANGENT'), `R=${R}`).toBe(0);
      expect(count(p, 'GRAZE_FALLBACK'), `R=${R}`).toBe(0);
    }
    expect(count(run(4, 'graze'), 'NO_TANGENT') + count(run(4, 'graze'), 'GRAZE_FALLBACK')).toBeGreaterThan(0);
    expect(count(run(2.1, 'cone'), 'NO_TANGENT')).toBeGreaterThan(0);
    expect(count(run(2.0, 'cone'), 'NO_TANGENT')).toBe(0);
  });

  it('G17 graze with R = c equals cone mode with R = c', () => {
    const base = { cones: { A: [0, 4], B: [3, 10], C: [-2, 14] } as Record<string, [number, number]>, route: 'A L, B R, C L', R: 0.6, c: 0.6 };
    const g = buildPath(track({ ...base, centre: 'graze' }));
    const k = buildPath(track({ ...base, centre: 'cone' }));
    close(g.length, k.length, 1e-9);
  });

  it('G19 a pinned offset that moves the contact off the ridden arc is flagged', () => {
    const t = track({ cones: { A: [0, 6] }, route: 'A L', centre: 'graze' });
    t.route.turns[0]!.offsetAngle = Math.PI / 2; // centre beyond the cone, contact on the near side
    const p = buildPath(t);
    expect(count(p, 'GRAZE_OFF_ARC')).toBe(1);
  });
});

describe('gates (G20–G21)', () => {
  it('G20 a separate finish gate is where the path ends; removing it returns to the start', () => {
    const base = { cones: { A: [2.5, 8] } as Record<string, [number, number]>, route: 'A R', centre: 'graze' as const };
    const withFinish = buildPath(track({ ...base, finish: { x: 5, y: 0 } }));
    const last = withFinish.segs[withFinish.segs.length - 1]!;
    expect(last.kind).toBe('line');
    if (last.kind === 'line') {
      close(last.b.x, 5);
      close(last.b.y, -1.5);
    }
    expect(count(withFinish, 'FINISH_ENTRY')).toBe(0);
    const noFinish = buildPath(track(base));
    const end = noFinish.segs[noFinish.segs.length - 1]!;
    if (end.kind === 'line') {
      close(end.b.x, 0);
      close(end.b.y, -1.5);
    }
  });

  it('G21 lane gate starts in the S lane and finishes in the G lane', () => {
    const p = buildPath(
      track({ cones: { A: [0, 6] }, route: 'A L', centre: 'graze', start: { type: 'box6-lanes', width: 2, depth: 3, startLane: 'right' } }),
    );
    const first = p.segs[0]!;
    const last = p.segs[p.segs.length - 1]!;
    if (first.kind === 'line') {
      close(first.a.x, 0.5);
      close(first.a.y, -1.5);
    }
    if (last.kind === 'line') {
      close(last.b.x, -0.5);
      close(last.b.y, -1.5);
    }
  });
});
