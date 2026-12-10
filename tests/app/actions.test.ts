import { beforeEach, describe, expect, it } from 'vitest';
import { cancelAll, deleteSelection, deleteTarget, flipSelectedTurn, toggleSnap, toggleTurnCentre } from '../../src/app/actions';
import { useEditor } from '../../src/app/store';
import { placeFinish } from '../../src/model/ops';
import { track } from '../helpers';

const st = () => useEditor.getState();
const course = () => track({ cones: { A: [0, 10], B: [0, 20], C: [0, 30] }, route: 'A L, B R, C L' });

beforeEach(() => {
  st().load(course());
  st().setMode('route');
});

describe('shared editor actions', () => {
  it('Delete in Route mode removes the last turn, or the one before the insertion point', () => {
    expect(deleteTarget(st())).toBe('lastTurn');
    expect(deleteSelection()).toBe(true);
    expect(st().track.route.turns).toHaveLength(2);
    st().setInsertAt(1);
    deleteSelection();
    expect(st().track.route.turns.map((t) => t.dir)).toEqual(['R']);
    expect(st().insertAt).toBe(0);
    // Nothing before the insertion point: nothing to delete.
    expect(deleteTarget(st())).toBeNull();
    expect(deleteSelection()).toBe(false);
  });

  it('Delete removes a selected turn range in one undo step', () => {
    st().select({ kind: 'turn', index: 2, end: 1 });
    expect(deleteTarget(st())).toBe('turns');
    deleteSelection();
    expect(st().track.route.turns).toHaveLength(1);
    expect(st().selection).toBeNull();
    st().undo();
    expect(st().track.route.turns).toHaveLength(3);
  });

  it('Delete in Layout mode removes the selected cone or the finish gate, not the start', () => {
    st().setMode('layout');
    expect(deleteTarget(st())).toBeNull();
    st().select({ kind: 'gate', key: 'start' });
    expect(deleteSelection()).toBe(false);
    st().select({ kind: 'cone', id: 'C' });
    deleteSelection();
    expect(st().track.cones.map((c) => c.id)).toEqual(['A', 'B']);
    st().apply((t) => placeFinish(t, 0, 40));
    st().select({ kind: 'gate', key: 'finish' });
    deleteSelection();
    expect(st().track.finish).toBeUndefined();
  });

  it('C and X act on a single selected turn only', () => {
    expect(flipSelectedTurn()).toBe(false);
    st().select({ kind: 'turn', index: 1 });
    flipSelectedTurn();
    expect(st().track.route.turns[1]!.dir).toBe('L');
    const before = st().track.route.turns[1]!.centre;
    toggleTurnCentre();
    expect(st().track.route.turns[1]!.centre).not.toBe(before);
    st().setMode('layout');
    expect(flipSelectedTurn()).toBe(false);
  });

  it('G toggles snap; Esc clears selection, tool and insertion point', () => {
    const snap = st().track.params.grid.snap;
    toggleSnap();
    expect(st().track.params.grid.snap).toBe(!snap);
    st().select({ kind: 'turn', index: 0 });
    st().setTool('pickTurn');
    st().setInsertAt(1);
    cancelAll();
    expect([st().selection, st().tool, st().insertAt]).toEqual([null, 'select', null]);
  });
});
