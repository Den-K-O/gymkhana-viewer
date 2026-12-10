/**
 * Editor commands shared by the keyboard shortcuts (App.tsx) and the on-screen toolbar
 * (editor/CanvasToolbar.tsx). Canvas-only commands (fit, zoom, flip the candidate side)
 * live in EditorCanvas, which owns the view.
 */
import { deleteCone, removeFinish, setParams } from '../model/ops';
import { deleteTurns, flipTurn, toggleCentre } from '../model/routeOps';
import { useEditor, type EditorState } from './store';

const st = () => useEditor.getState();

/** The selected turn range [lo, hi], or null. */
export function selectedTurns(s: Pick<EditorState, 'selection'>): [number, number] | null {
  const sel = s.selection;
  if (sel?.kind !== 'turn') return null;
  const end = sel.end ?? sel.index;
  return [Math.min(sel.index, end), Math.max(sel.index, end)];
}

/** What Delete would remove now, or null when it does nothing. */
export function deleteTarget(s: Pick<EditorState, 'mode' | 'selection' | 'insertAt' | 'track'>): 'turns' | 'lastTurn' | 'cone' | 'finish' | null {
  if (s.mode === 'route') {
    if (s.selection?.kind === 'turn') return 'turns';
    return (s.insertAt ?? s.track.route.turns.length) > 0 ? 'lastTurn' : null;
  }
  if (s.mode === 'layout') {
    if (s.selection?.kind === 'cone') return 'cone';
    if (s.selection?.kind === 'gate' && s.selection.key === 'finish') return 'finish';
  }
  return null;
}

/**
 * Delete: in Route mode the selected turns, else the turn just before the insertion point
 * (the last one when appending); in Layout mode the selected cone or the finish gate.
 * Returns whether anything was removed.
 */
export function deleteSelection(): boolean {
  const s = st();
  const target = deleteTarget(s);
  if (target === 'turns') {
    const [lo, hi] = selectedTurns(s)!;
    s.apply((t) => deleteTurns(t, lo, hi));
    s.select(null);
  } else if (target === 'lastTurn') {
    const i = (s.insertAt ?? s.track.route.turns.length) - 1;
    s.apply((t) => deleteTurns(t, i));
    if (s.insertAt !== null) s.setInsertAt(i);
  } else if (target === 'cone' && s.selection?.kind === 'cone') {
    const id = s.selection.id;
    s.apply((t) => deleteCone(t, id));
    s.select(null);
  } else if (target === 'finish') {
    s.apply(removeFinish);
    s.select(null);
  } else return false;
  return true;
}

/** The single selected turn in Route mode, for C and X. */
function singleTurn(): number | null {
  const s = st();
  if (s.mode !== 'route') return null;
  const r = selectedTurns(s);
  return r ? r[0] : null;
}

/** C: toggle the selected turn's centre between graze and on-the-cone. */
export function toggleTurnCentre(): boolean {
  const i = singleTurn();
  if (i === null) return false;
  st().apply((t) => toggleCentre(t, i));
  return true;
}

/** X: flip the selected turn's direction. */
export function flipSelectedTurn(): boolean {
  const i = singleTurn();
  if (i === null) return false;
  st().apply((t) => flipTurn(t, i));
  return true;
}

/** G: grid snap on/off. */
export function toggleSnap(): void {
  st().apply((t) => setParams(t, { grid: { ...t.params.grid, snap: !t.params.grid.snap } }));
}

/** Esc: drop the selection, the tool and the insertion point. */
export function cancelAll(): void {
  const s = st();
  s.select(null);
  s.setTool('select');
  s.setInsertAt(null);
}

/** Run time of the current simulation (set by App each render), for Space and the Play button. */
export const runTime = { current: 0 };
