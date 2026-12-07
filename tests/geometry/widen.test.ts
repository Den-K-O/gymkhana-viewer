import { describe, expect, it } from 'vitest';
import { buildPath } from '../../src/geometry/route';
import { parseTrack } from '../../src/model/schema';
import type { Track } from '../../src/model/types';

/** A Shiso-style GP (a user track): four cones 4 m apart in a line, two pivots, U-turns at both ends. */
const TURNS: [string, 'L' | 'R', number?, number?][] = [
  ['A', 'R'], ['B', 'L'], ['C', 'R'], ['D', 'L'], ['C', 'R'], ['B', 'L'], ['A', 'R'], ['B', 'L'], ['P1', 'L'], ['P2', 'R'],
  ['C', 'R'], ['D', 'L'], ['C', 'R'], ['P1', 'R'], ['P2', 'L'], ['B', 'L'], ['A', 'R'], ['D', 'L'], ['A', 'R'],
  ['D', 'R', 1, -Math.PI / 2], ['A', 'L', 1, Math.PI / 2],
];
const shiso = (R = 2, pin12 = 0.0714): Track =>
  parseTrack({
    schema: 1,
    name: 'Shiso GP',
    start: { type: 'line2', x: 0, y: 0, rotation: Math.PI / 2, width: 2, depth: 0 },
    cones: ['A', 'B', 'C', 'D'].map((id, i) => ({ id, x: 0, y: 4 + 4 * i, label: id })),
    pivots: [{ id: 'P1', x: -2.5, y: 10 }, { id: 'P2', x: 2, y: 10 }],
    route: {
      turns: TURNS.map(([at, dir, laps, pin], i) => ({
        at: at.startsWith('P') ? { pivot: at } : { cone: at },
        dir,
        extraLaps: laps ?? 0,
        ...(i === 11 ? { offsetAngle: pin12 } : pin !== undefined ? { offsetAngle: pin } : {}),
      })),
    },
    params: { turnRadius: R, bikeMinRadius: 1.4, coneClearance: 0.6, defaultCentre: 'graze', fluidity: 1, grid: { step: 0.5, snap: true }, sim: { maxLeanDeg: 52, accel: 7, brake: 8.5, vMax: 14, leanRateDeg: 240, minTransition: 0.3 } },
  });
const codes = (t: Track) => buildPath(t).issues.map((i) => i.code);

describe('widening the graze', () => {
  it('leaves a line that already works alone', () => {
    const p = buildPath(shiso());
    expect(p.issues.filter((i) => i.code === 'GRAZE_WIDENED' || i.code === 'GRAZE_FALLBACK' || i.severity === 'error')).toEqual([]);
    expect(p.turns.every((t) => t.mode !== 'graze' || t.graze === 0.6)).toBe(true);
  });

  it('moves a pinned centre towards its cone until the line connects', () => {
    // Turn 12 (D, left) pinned in line with the cones, towards C: at 0.6 m its circle runs
    // into the C turns either side (no tangent) and the other graze turns fall back.
    for (const deg of [-30, -60, -90, -120, -150]) {
      const p = buildPath(shiso(2, (deg * Math.PI) / 180));
      const t = p.turns[11]!;
      expect(p.issues.filter((i) => i.severity === 'error' || i.code === 'GRAZE_FALLBACK'), `${deg}°`).toEqual([]);
      expect(t.mode).toBe('graze');
      expect(t.graze!, `${deg}°`).toBeGreaterThan(0.6);
      expect(t.graze!).toBeLessThan(2);
      // Still on the pinned direction, the cone still touched at the graze distance.
      const a = Math.atan2(t.centre.y - 16, t.centre.x);
      expect(Math.abs(Math.atan2(Math.sin(a - (deg * Math.PI) / 180), Math.cos(a - (deg * Math.PI) / 180)))).toBeLessThan(1e-9);
      expect(Math.hypot(t.touch!.x, t.touch!.y - 16)).toBeCloseTo(t.graze!, 9);
      expect(p.issues.some((i) => i.code === 'GRAZE_WIDENED' && i.turn === 11)).toBe(true);
    }
  });

  it('widens auto turns that would fall back to the cone', () => {
    // At R 1.8 the U-turns 17–19 lose the apex rule; widened, they still graze.
    const c = codes(shiso(1.8));
    expect(c).not.toContain('GRAZE_FALLBACK');
    expect(c).toContain('GRAZE_WIDENED');
    expect(c).not.toContain('NO_TANGENT');
  });
});
