import { describe, expect, it } from 'vitest';
import {
  addPivot,
  deleteLastTurn,
  deleteTurns,
  flipTurn,
  insertTurn,
  movePivot,
  nextPivotId,
  setRepeat,
  toggleCentre,
  turnLabel,
  updateTurn,
} from '../../src/model/routeOps';
import { track } from '../helpers';

const ids = (t: ReturnType<typeof track>) => t.route.turns.map((x) => turnLabel(t, x));

describe('route ops', () => {
  const base = () => track({ cones: { A: [0, 5], B: [0, 10], C: [0, 15] }, route: 'A L, B R' });

  it('insertTurn appends, inserts, and merges a same-anchor same-direction turn into a lap', () => {
    const t = base();
    const a = insertTurn(t, 2, { at: { cone: 'C' }, dir: 'L' });
    expect(ids(a.track)).toEqual(['A L', 'B R', 'C L']);
    expect(a.index).toBe(2);
    const lap = insertTurn(a.track, 3, { at: { cone: 'C' }, dir: 'L' });
    expect(ids(lap.track)).toEqual(['A L', 'B R', 'C L ×2']);
    expect(lap.index).toBe(2);
    const opp = insertTurn(a.track, 3, { at: { cone: 'C' }, dir: 'R' });
    expect(ids(opp.track)).toEqual(['A L', 'B R', 'C L', 'C R']);
    const mid = insertTurn(t, 1, { at: { cone: 'C' }, dir: 'R' });
    expect(ids(mid.track)).toEqual(['A L', 'C R', 'B R']);
    expect(t.route.turns).toHaveLength(2); // input untouched
  });

  it('insertion shifts repeat blocks and print splits after the insertion point', () => {
    const t = track({ cones: { A: [0, 5], B: [0, 10], C: [0, 15] }, route: 'A L, B R, A L, B R' });
    t.route.repeats = [{ from: 1, to: 2, times: 3 }];
    t.route.printSplits = [0, 2];
    const r = insertTurn(t, 1, { at: { cone: 'C' }, dir: 'L' }).track;
    expect(r.route.repeats).toEqual([{ from: 2, to: 3, times: 3 }]);
    expect(r.route.printSplits).toEqual([0, 3]);
    // inserting inside a block extends it
    const inside = insertTurn(t, 2, { at: { cone: 'C' }, dir: 'L' }).track;
    expect(inside.route.repeats).toEqual([{ from: 1, to: 3, times: 3 }]);
  });

  it('updateTurn: identity on no change, clears optional fields when set to undefined', () => {
    const t = updateTurn(base(), 0, { offsetAngle: 1, centre: 'graze' });
    expect(t.route.turns[0]).toMatchObject({ offsetAngle: 1, centre: 'graze' });
    expect(updateTurn(t, 0, { offsetAngle: 1 })).toBe(t);
    const cleared = updateTurn(t, 0, { offsetAngle: undefined, centre: undefined });
    expect('offsetAngle' in cleared.route.turns[0]!).toBe(false);
    expect('centre' in cleared.route.turns[0]!).toBe(false);
    expect(updateTurn(t, 0, { extraLaps: -3 }).route.turns[0]!.extraLaps).toBe(0);
    expect(updateTurn(t, 9, { dir: 'R' })).toBe(t);
  });

  it('flip drops a pinned centre; C toggles between graze and cone from the default', () => {
    const t = updateTurn(base(), 0, { offsetAngle: 1 });
    const f = flipTurn(t, 0);
    expect(f.route.turns[0]!.dir).toBe('R');
    expect(f.route.turns[0]!.offsetAngle).toBeUndefined();
    // helpers' default centre is 'cone'
    const g = toggleCentre(base(), 0);
    expect(g.route.turns[0]!.centre).toBe('graze');
    expect(toggleCentre(g, 0).route.turns[0]!.centre).toBe('cone');
  });

  it('deleting turns prunes pivots nobody uses', () => {
    const p = addPivot(base(), 3, 8);
    expect(p.id).toBe('P1');
    const t = insertTurn(p.track, 2, { at: { pivot: 'P1' }, dir: 'L' }).track;
    expect(nextPivotId(t)).toBe('P2');
    expect(ids(t)).toEqual(['A L', 'B R', 'P1 L']);
    const d = deleteLastTurn(t);
    expect(d.pivots).toEqual([]);
    expect(deleteTurns(t, 0, 1).pivots).toHaveLength(1);
    expect(movePivot(t, 'P1', 3, 8)).toBe(t);
    expect(movePivot(t, 'P1', 4, 8).pivots[0]).toEqual({ id: 'P1', x: 4, y: 8 });
  });

  it('setRepeat replaces overlapping blocks; times ≤ 1 removes; bad ranges are ignored', () => {
    const t = track({ cones: { A: [0, 5], B: [0, 10] }, route: 'A L, B R, A L, B R, A L' });
    const r1 = setRepeat(t, 0, 1, 5);
    expect(r1.route.repeats).toEqual([{ from: 0, to: 1, times: 5 }]);
    const r2 = setRepeat(r1, 3, 4, 2);
    expect(r2.route.repeats).toHaveLength(2);
    const r3 = setRepeat(r2, 1, 3, 3); // overlaps both
    expect(r3.route.repeats).toEqual([{ from: 1, to: 3, times: 3 }]);
    expect(setRepeat(r3, 1, 3, 1).route.repeats).toBeUndefined();
    expect(setRepeat(t, 3, 1, 2)).toBe(t);
    expect(setRepeat(t, 0, 9, 2)).toBe(t);
  });
});
