/**
 * Pure route-editing operations (SPEC §5.2 Route mode). Like ops.ts, they never mutate.
 * Indices are into track.route.turns (the stored list, before repeat expansion).
 */
import { removeTurns } from './ops';
import type { Dir, RepeatBlock, Track, Turn, TurnAt } from './types';

export const sameAt = (a: TurnAt, b: TurnAt): boolean =>
  ('cone' in a && 'cone' in b && a.cone === b.cone) || ('pivot' in a && 'pivot' in b && a.pivot === b.pivot);

export const flipDir = (d: Dir): Dir => (d === 'L' ? 'R' : 'L');

/** Position of a turn anchor, or undefined if the cone / pivot is missing. */
export function anchorOf(track: Track, at: TurnAt): { x: number; y: number } | undefined {
  const p = 'cone' in at ? track.cones.find((c) => c.id === at.cone) : track.pivots.find((q) => q.id === at.pivot);
  return p && { x: p.x, y: p.y };
}

/**
 * Add a turn before index `at` (turns.length = append). If the turn just before the
 * insertion point is around the same anchor in the same direction, it gains a lap instead
 * (the geometry would merge them anyway). Returns the index of the turn that changed.
 */
export function insertTurn(track: Track, index: number, turn: Omit<Turn, 'extraLaps'> & { extraLaps?: number }): { track: Track; index: number } {
  const turns = track.route.turns;
  const i = Math.max(0, Math.min(index, turns.length));
  const prev = turns[i - 1];
  if (prev && sameAt(prev.at, turn.at) && prev.dir === turn.dir) {
    return { track: updateTurn(track, i - 1, { extraLaps: prev.extraLaps + 1 + (turn.extraLaps ?? 0) }), index: i - 1 };
  }
  const t: Turn = { ...turn, extraLaps: turn.extraLaps ?? 0 };
  const next = [...turns.slice(0, i), t, ...turns.slice(i)];
  // Shift repeat blocks and print splits that sit after the insertion point.
  const repeats = track.route.repeats?.map((r) => ({ ...r, from: r.from >= i ? r.from + 1 : r.from, to: r.to >= i ? r.to + 1 : r.to }));
  const printSplits = track.route.printSplits?.map((k) => (k >= i ? k + 1 : k));
  return { track: { ...track, route: withExtras(next, repeats, printSplits) }, index: i };
}

export function updateTurn(track: Track, index: number, patch: Partial<Turn>): Track {
  const t = track.route.turns[index];
  if (!t) return track;
  const next: Turn = { ...t, ...patch };
  if (patch.offsetAngle === undefined && 'offsetAngle' in patch) delete next.offsetAngle;
  if (patch.centre === undefined && 'centre' in patch) delete next.centre;
  next.extraLaps = Math.max(0, Math.floor(next.extraLaps));
  if (JSON.stringify(next) === JSON.stringify(t)) return track;
  const turns = track.route.turns.slice();
  turns[index] = next;
  return { ...track, route: { ...track.route, turns } };
}

export function flipTurn(track: Track, index: number): Track {
  const t = track.route.turns[index];
  // A pinned graze centre belongs to one side of the cone; drop it with the flip.
  return t ? updateTurn(track, index, { dir: flipDir(t.dir), offsetAngle: undefined }) : track;
}

/** Cycle the centre mode of a cone turn: graze ↔ cone (an explicit value always). */
export function toggleCentre(track: Track, index: number): Track {
  const t = track.route.turns[index];
  if (!t || !('cone' in t.at)) return track;
  const cur = t.centre ?? track.params.defaultCentre;
  return updateTurn(track, index, { centre: cur === 'graze' ? 'cone' : 'graze', offsetAngle: undefined });
}

/** Delete turns [from, to] and any pivots no longer used. */
export function deleteTurns(track: Track, from: number, to = from): Track {
  return prunePivots(removeTurns(track, (_t, i) => i >= from && i <= to));
}

export const deleteLastTurn = (track: Track): Track =>
  track.route.turns.length ? deleteTurns(track, track.route.turns.length - 1) : track;

/**
 * Repeat turns [from, to] `times` times in total. Blocks overlapping the range are
 * replaced; times ≤ 1 just removes them.
 */
export function setRepeat(track: Track, from: number, to: number, times: number): Track {
  const n = track.route.turns.length;
  if (from < 0 || to >= n || from > to) return track;
  const kept = (track.route.repeats ?? []).filter((r) => r.to < from || r.from > to);
  const k = Math.floor(times);
  const repeats = k > 1 ? [...kept, { from, to, times: k }].sort((a, b) => a.from - b.from) : kept;
  return { ...track, route: withExtras(track.route.turns, repeats, track.route.printSplits) };
}

/** The repeat block containing turn `index`, if any. */
export function repeatAt(track: Track, index: number): RepeatBlock | undefined {
  return track.route.repeats?.find((r) => index >= r.from && index <= r.to);
}

export function nextPivotId(track: Track): string {
  const used = new Set(track.pivots.map((p) => p.id));
  for (let i = 1; ; i++) if (!used.has(`P${i}`)) return `P${i}`;
}

export function addPivot(track: Track, x: number, y: number): { track: Track; id: string } {
  const id = nextPivotId(track);
  return { track: { ...track, pivots: [...track.pivots, { id, x, y }] }, id };
}

export function movePivot(track: Track, id: string, x: number, y: number): Track {
  let changed = false;
  const pivots = track.pivots.map((p) => {
    if (p.id !== id || (p.x === x && p.y === y)) return p;
    changed = true;
    return { ...p, x, y };
  });
  return changed ? { ...track, pivots } : track;
}

/** Pivots exist only for the route; drop those no turn refers to. */
export function prunePivots(track: Track): Track {
  const used = new Set(track.route.turns.flatMap((t) => ('pivot' in t.at ? [t.at.pivot] : [])));
  const pivots = track.pivots.filter((p) => used.has(p.id));
  return pivots.length === track.pivots.length ? track : { ...track, pivots };
}

/** Short text for a turn, as in the turn list: "A L", "P1 R ×3". */
/** "A L ×2". `dirs` gives the direction letters (the UI's language; L/R by default). */
export function turnLabel(track: Track, t: Turn, dirs: Record<Turn['dir'], string> = { L: 'L', R: 'R' }): string {
  const at = t.at;
  const name = 'cone' in at ? (track.cones.find((c) => c.id === at.cone)?.label ?? at.cone) : at.pivot;
  return `${name} ${dirs[t.dir]}${t.extraLaps > 0 ? ` ×${t.extraLaps + 1}` : ''}`;
}

function withExtras(turns: Turn[], repeats?: RepeatBlock[], printSplits?: number[]): Track['route'] {
  const route: Track['route'] = { turns };
  if (repeats?.length) route.repeats = repeats;
  if (printSplits?.length) route.printSplits = printSplits;
  return route;
}
