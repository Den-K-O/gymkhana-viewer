import { describe, expect, it } from 'vitest';
import { labelAt, nextConeLabel } from '../../src/model/ids';
import {
  addCone,
  deleteCone,
  moveCone,
  placeFinish,
  placeRelative,
  removeFinish,
  removeTurns,
  setParams,
  snap,
  snapPoint,
  updateCone,
  updateGate,
} from '../../src/model/ops';
import { emptyTrack } from '../../src/model/defaults';
import { track } from '../helpers';

describe('ids', () => {
  it('labels run A..Z, AA, AB..', () => {
    expect([0, 1, 25, 26, 27, 51, 52, 701, 702].map(labelAt)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA']);
  });
  it('next label skips used ones', () => {
    const t = track({ cones: { A: [0, 5], C: [0, 10] } });
    expect(nextConeLabel(t)).toBe('B');
    expect(nextConeLabel(emptyTrack())).toBe('A');
  });
});

describe('snap', () => {
  it('rounds to the step and avoids -0 and float noise', () => {
    expect(snap(1.26, 0.5)).toBe(1.5);
    expect(snap(-0.2, 0.5)).toBe(0);
    expect(Object.is(snap(-0.2, 0.5), -0)).toBe(false);
    expect(snap(0.3, 0.1)).toBe(0.3);
    expect(snap(0.7, 0)).toBe(0.7);
    expect(snapPoint(1.26, 2.74, 0.25, true)).toEqual({ x: 1.25, y: 2.75 });
    expect(snapPoint(1.26, 2.74, 0.25, false)).toEqual({ x: 1.26, y: 2.74 });
  });
});

describe('cone ops', () => {
  it('addCone appends with the next free label and leaves the input untouched', () => {
    const t0 = emptyTrack();
    const { track: t1, id } = addCone(t0, 1, 5);
    expect(t0.cones).toHaveLength(0);
    expect(t1.cones).toEqual([{ id, x: 1, y: 5, label: 'A' }]);
    const { track: t2 } = addCone(t1, 2, 6);
    expect(t2.cones[1]!.label).toBe('B');
  });

  it('moveCone / updateCone return the same object when nothing changes', () => {
    const t = track({ cones: { A: [0, 5] } });
    expect(moveCone(t, 'A', 0, 5)).toBe(t);
    expect(updateCone(t, 'missing', { x: 1 })).toBe(t);
    const m = moveCone(t, 'A', 1, 6);
    expect(m.cones[0]).toMatchObject({ x: 1, y: 6 });
  });

  it('placeRelative offsets from a reference cone', () => {
    const t = track({ cones: { A: [1, 5], B: [0, 0] } });
    expect(placeRelative(t, 'B', 'A', 0, 7).cones[1]).toMatchObject({ x: 1, y: 12 });
    expect(placeRelative(t, 'B', 'nope', 0, 7)).toBe(t);
  });

  it('deleteCone removes its turns and remaps repeats and print splits', () => {
    const t = track({ cones: { A: [0, 5], B: [0, 10], C: [0, 15] }, route: 'A L, B R, C L, B R, A L' });
    t.route.repeats = [
      { from: 0, to: 1, times: 2 },
      { from: 1, to: 1, times: 3 },
      { from: 2, to: 4, times: 2 },
    ];
    t.route.printSplits = [1, 2, 3];
    const d = deleteCone(t, 'B');
    expect(d.cones.map((c) => c.id)).toEqual(['A', 'C']);
    expect(d.route.turns.map((x) => ('cone' in x.at ? x.at.cone : ''))).toEqual(['A', 'C', 'A']);
    // [0..1] → [0..0]; [1..1] vanishes; [2..4] → [1..2]
    expect(d.route.repeats).toEqual([
      { from: 0, to: 0, times: 2 },
      { from: 1, to: 2, times: 2 },
    ]);
    // split after old 1 (B) → after new 0; after old 2 → 1; after old 3 (B) → 1 (deduplicated)
    expect(d.route.printSplits).toEqual([0, 1]);
  });

  it('removeTurns is identity when nothing is dropped', () => {
    const t = track({ cones: { A: [0, 5] }, route: 'A L' });
    expect(removeTurns(t, () => false)).toBe(t);
    expect(deleteCone(t, 'zzz')).toBe(t);
  });
});

describe('gate ops', () => {
  it('switching to line2 zeroes depth; back to a box restores a depth', () => {
    const t = track({ cones: {} });
    const l = updateGate(t, 'start', { type: 'line2' });
    expect(l.start.depth).toBe(0);
    const b = updateGate(l, 'start', { type: 'box4' });
    expect(b.start.depth).toBe(3);
  });

  it('lanes gate gets a start lane; other types drop it', () => {
    const t = track({ cones: {} });
    const lanes = updateGate(t, 'start', { type: 'box6-lanes' });
    expect(lanes.start.startLane).toBe('right');
    expect(updateGate(lanes, 'start', { type: 'box4' }).start.startLane).toBeUndefined();
  });

  it('placeFinish copies the start gate (lanes become a plain box) and removeFinish undoes it', () => {
    const t = updateGate(track({ cones: {} }), 'start', { type: 'box6-lanes', width: 2 });
    const f = placeFinish(t, 3, 20);
    expect(f.finish).toMatchObject({ type: 'box4', width: 2, x: 3, y: 20 });
    expect(f.finish!.startLane).toBeUndefined();
    // beyond the course (no cones → aims at the start): faces back down the course
    expect(f.finish!.rotation).toBeCloseTo(-Math.PI / 2);
    const r = removeFinish(f);
    expect('finish' in r).toBe(false);
    expect(updateGate(r, 'finish', { x: 1 })).toBe(r);
  });

  it('a placed finish faces the cones, in 90° steps', () => {
    const t = track({ cones: { A: [0, 5], B: [0, 15] } });
    expect(placeFinish(t, 0, 30).finish!.rotation).toBeCloseTo(-Math.PI / 2);
    expect(placeFinish(t, -8, 11).finish!.rotation).toBeCloseTo(0);
    expect(placeFinish(t, 8, 9).finish!.rotation).toBeCloseTo(Math.PI);
    expect(placeFinish(t, 0, -10, 1).finish!.rotation).toBe(1);
  });

  it('setParams merges', () => {
    const t = setParams(emptyTrack(), { turnRadius: 3.5 });
    expect(t.params.turnRadius).toBe(3.5);
    expect(t.params.coneClearance).toBe(0.6);
  });
});
