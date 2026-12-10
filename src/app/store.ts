/**
 * Editor state: the track plus undo/redo history, selection, mode and tool.
 * Track snapshots are immutable, so history is a stack of references.
 */
import { create } from 'zustand';
import { emptyTrack } from '../model/defaults';
import type { GateKey } from '../model/ops';
import type { Track } from '../model/types';

export type Mode = 'layout' | 'route' | 'preview' | 'print';
/** pickTurn: the next click on the route selects a turn (Ctrl+click without a keyboard). */
export type Tool = 'select' | 'placeFinish' | 'pivot' | 'pickTurn';
export type Selection =
  | { kind: 'cone'; id: string }
  | { kind: 'gate'; key: GateKey }
  /** Turns [index, end ?? index] of route.turns (a range is made by shift-clicking the list). */
  | { kind: 'turn'; index: number; end?: number }
  | null;

const HISTORY_LIMIT = 200;

export interface EditorState {
  track: Track;
  past: Track[];
  future: Track[];
  /** Snapshot taken at the start of a drag; the whole drag becomes one undo step. */
  gestureBase: Track | null;
  selection: Selection;
  mode: Mode;
  tool: Tool;
  /** Incremented on every load(); the canvas re-fits when it changes. */
  loadSeq: number;
  /** Route mode: new turns are inserted before this index (null = appended at the end). */
  insertAt: number | null;
  /** The user manual is open over the canvas. */
  helpOpen: boolean;

  /** Apply an edit as one undo step (no-op if the function returns the same track). */
  apply: (fn: (t: Track) => Track) => void;
  beginGesture: () => void;
  /** Live update during a gesture, without touching history. */
  preview: (fn: (t: Track) => Track) => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
  /** Replace the whole track (open file, new, example) and clear history. */
  load: (t: Track) => void;
  select: (s: Selection) => void;
  setMode: (m: Mode) => void;
  setTool: (t: Tool) => void;
  setInsertAt: (i: number | null) => void;
  setHelp: (open: boolean) => void;
}

const push = (past: Track[], t: Track) => [...past, t].slice(-HISTORY_LIMIT);

export const useEditor = create<EditorState>()((set, get) => ({
  track: emptyTrack(),
  past: [],
  future: [],
  gestureBase: null,
  selection: null,
  mode: 'layout',
  tool: 'select',
  loadSeq: 0,
  insertAt: null,
  helpOpen: false,

  apply: (fn) => {
    const { track, past, gestureBase } = get();
    const next = fn(track);
    if (next === track) return;
    if (gestureBase) set({ track: next });
    else set({ track: next, past: push(past, track), future: [] });
  },
  beginGesture: () => {
    if (!get().gestureBase) set({ gestureBase: get().track });
  },
  preview: (fn) => {
    const { track } = get();
    const next = fn(track);
    if (next !== track) set({ track: next });
  },
  endGesture: () => {
    const { gestureBase, track, past } = get();
    if (!gestureBase) return;
    if (gestureBase === track) set({ gestureBase: null });
    else set({ gestureBase: null, past: push(past, gestureBase), future: [] });
  },
  undo: () => {
    const { past, track, future } = get();
    const prev = past[past.length - 1];
    if (!prev) return;
    set({ track: prev, past: past.slice(0, -1), future: [track, ...future], ...fixRefs(get(), prev) });
  },
  redo: () => {
    const { past, track, future } = get();
    const next = future[0];
    if (!next) return;
    set({ track: next, past: push(past, track), future: future.slice(1), ...fixRefs(get(), next) });
  },
  load: (t) =>
    set((s) => ({ track: t, past: [], future: [], gestureBase: null, selection: null, tool: 'select', insertAt: null, loadSeq: s.loadSeq + 1 })),
  select: (s) => set({ selection: s }),
  setMode: (m) => set((s) => ({ mode: m, tool: 'select', insertAt: null, selection: m === s.mode ? s.selection : null })),
  setTool: (t) => set({ tool: t }),
  setInsertAt: (i) => set((s) => ({ insertAt: i === null || i >= s.track.route.turns.length ? null : Math.max(0, i) })),
  setHelp: (open) => set({ helpOpen: open }),
}));

/** Drop a selection that no longer exists in the given track. */
export function validSelection(sel: Selection, t: Track): Selection {
  if (!sel) return null;
  if (sel.kind === 'cone') return t.cones.some((c) => c.id === sel.id) ? sel : null;
  if (sel.kind === 'turn') {
    const n = t.route.turns.length;
    if (sel.index >= n) return null;
    return sel.end !== undefined && sel.end >= n ? { kind: 'turn', index: sel.index, end: n - 1 } : sel;
  }
  return sel.key === 'finish' && !t.finish ? null : sel;
}

/** Selection and insert cursor adjusted to a track restored by undo/redo. */
function fixRefs(s: EditorState, t: Track): Pick<EditorState, 'selection' | 'insertAt'> {
  return { selection: validSelection(s.selection, t), insertAt: s.insertAt !== null && s.insertAt < t.route.turns.length ? s.insertAt : null };
}
