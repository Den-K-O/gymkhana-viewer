import { beforeEach, describe, expect, it } from 'vitest';
import { useEditor } from '../../src/app/store';
import { emptyTrack } from '../../src/model/defaults';
import { addCone, moveCone, placeFinish, removeFinish } from '../../src/model/ops';

const st = () => useEditor.getState();

beforeEach(() => st().load(emptyTrack()));

describe('editor store', () => {
  it('apply pushes one undo step; undo/redo walk the history', () => {
    let id = '';
    st().apply((t) => {
      const r = addCone(t, 0, 5);
      id = r.id;
      return r.track;
    });
    st().apply((t) => moveCone(t, id, 1, 5));
    expect(st().past).toHaveLength(2);
    st().undo();
    expect(st().track.cones[0]!.x).toBe(0);
    st().undo();
    expect(st().track.cones).toHaveLength(0);
    st().undo(); // nothing left: no-op
    st().redo();
    st().redo();
    expect(st().track.cones[0]!.x).toBe(1);
    expect(st().future).toHaveLength(0);
  });

  it('a no-op edit does not create history; a new edit clears redo', () => {
    st().apply((t) => t);
    expect(st().past).toHaveLength(0);
    st().apply((t) => addCone(t, 0, 5).track);
    st().undo();
    expect(st().future).toHaveLength(1);
    st().apply((t) => addCone(t, 0, 6).track);
    expect(st().future).toHaveLength(0);
  });

  it('a gesture (drag) is a single undo step, however many previews it had', () => {
    let id = '';
    st().apply((t) => {
      const r = addCone(t, 0, 5);
      id = r.id;
      return r.track;
    });
    st().beginGesture();
    for (let i = 1; i <= 10; i++) st().preview((t) => moveCone(t, id, i, 5));
    st().endGesture();
    expect(st().past).toHaveLength(2);
    expect(st().track.cones[0]!.x).toBe(10);
    st().undo();
    expect(st().track.cones[0]!.x).toBe(0);
  });

  it('apply during a gesture folds into it; an empty gesture leaves no history', () => {
    st().beginGesture();
    st().endGesture();
    expect(st().past).toHaveLength(0);
    st().beginGesture();
    st().apply((t) => addCone(t, 0, 5).track);
    st().apply((t) => addCone(t, 0, 6).track);
    st().endGesture();
    expect(st().past).toHaveLength(1);
  });

  it('undo drops a selection that no longer exists', () => {
    let id = '';
    st().apply((t) => {
      const r = addCone(t, 0, 5);
      id = r.id;
      return r.track;
    });
    st().select({ kind: 'cone', id });
    st().undo();
    expect(st().selection).toBeNull();

    st().apply((t) => placeFinish(t, 0, 20));
    st().select({ kind: 'gate', key: 'finish' });
    st().apply(removeFinish);
    st().undo();
    expect(st().selection).toEqual({ kind: 'gate', key: 'finish' });
    st().undo();
    expect(st().selection).toBeNull();
  });

  it('load resets history and selection and bumps loadSeq', () => {
    st().apply((t) => addCone(t, 0, 5).track);
    st().select({ kind: 'gate', key: 'start' });
    st().setTool('placeFinish');
    const seq = st().loadSeq;
    st().load(emptyTrack('x'));
    expect(st()).toMatchObject({ past: [], future: [], selection: null, tool: 'select', loadSeq: seq + 1 });
    expect(st().track.name).toBe('x');
  });
});
