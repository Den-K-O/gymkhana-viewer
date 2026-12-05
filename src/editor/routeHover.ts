/**
 * Route-mode candidate turn under the cursor (SPEC §5.2): which anchor, which side, and
 * the track as it would be after the click. Pure, so it is unit-tested without a DOM.
 */
import { startTerminal } from '../geometry/gate';
import { sideFromClick } from '../geometry/side';
import type { Issue, Path } from '../geometry/types';
import { cross, dist, sub, type Vec } from '../geometry/vec';
import { addPivot, anchorOf, flipDir, insertTurn } from '../model/routeOps';
import type { Dir, Track, TurnAt } from '../model/types';

export interface Candidate {
  at: TurnAt;
  dir: Dir;
  anchor: Vec;
  /** A new free pivot would be created at `anchor`. */
  newPivot: boolean;
  /** Track after the click. */
  track: Track;
  /** Index in route.turns of the turn added (or given an extra lap). */
  index: number;
  /** The click adds a lap to the turn before the insertion point. */
  lap: boolean;
}

export interface CandidateOpts {
  /** Insert before this index; null = append. */
  insertAt: number | null;
  /** Place a free pivot at the cursor instead of turning around a cone (Alt). */
  pivot: boolean;
  /** Tab: invert the side the rule picked. */
  flip: boolean;
  /** Search radius around the cursor for the nearest cone or pivot, metres. */
  reach: number;
  /** Where a new pivot goes (grid snap). */
  snap?: (p: Vec) => Vec;
}

/** Where the route is coming from at the insertion point: previous anchor, or the start. */
export function routeFrom(track: Track, index: number): { from: Vec; heading: Vec } {
  const turns = track.route.turns;
  const st = startTerminal(track);
  const anchors: Vec[] = [st.point];
  for (let i = 0; i < index; i++) {
    const a = anchorOf(track, turns[i]!.at);
    if (a) anchors.push(a);
  }
  const from = anchors[anchors.length - 1]!;
  const before = anchors[anchors.length - 2];
  const heading = before && dist(before, from) > 1e-9 ? sub(from, before) : st.axis;
  return { from, heading };
}

export function routeCandidate(track: Track, cursor: Vec, o: CandidateOpts): Candidate | null {
  const turns = track.route.turns;
  const index = o.insertAt ?? turns.length;
  const { from, heading } = routeFrom(track, index);
  const prev = turns[index - 1];

  if (o.pivot) {
    const p = o.snap ? o.snap(cursor) : cursor;
    if (dist(p, from) < 1e-6) return null;
    // A pivot turns towards the side it was placed on, relative to the current heading.
    let dir: Dir = cross(heading, sub(p, from)) > 0 ? 'L' : 'R';
    if (o.flip) dir = flipDir(dir);
    const added = addPivot(track, p.x, p.y);
    const at = { pivot: added.id };
    const r = insertTurn(added.track, index, { at, dir });
    return { at, dir, anchor: p, newPivot: true, track: r.track, index: r.index, lap: false };
  }

  // Nearest cone or existing pivot within reach.
  let best: { at: TurnAt; p: Vec; d: number } | null = null;
  for (const c of track.cones) {
    const d = dist(c, cursor);
    if (d <= o.reach && (!best || d < best.d)) best = { at: { cone: c.id }, p: c, d };
  }
  for (const q of track.pivots) {
    const d = dist(q, cursor);
    if (d <= o.reach && (!best || d < best.d)) best = { at: { pivot: q.id }, p: q, d };
  }
  if (!best) return null;
  const anchor = { x: best.p.x, y: best.p.y };

  const samePrev = prev && anchorOf(track, prev.at) && dist(anchorOf(track, prev.at)!, anchor) < 1e-9;
  let dir: Dir = samePrev ? prev!.dir : sideFromClick(from, anchor, cursor);
  if (o.flip) dir = flipDir(dir);
  const r = insertTurn(track, index, { at: best.at, dir });
  return { at: best.at, dir, anchor, newPivot: false, track: r.track, index: r.index, lap: r.index === index - 1 };
}

/** Errors and warnings (e.g. CONE_HIT) the candidate path has that the current one does not, compared by code and cone. */
export function newErrors(current: Path, candidate: Path): Issue[] {
  const key = (i: Issue) => `${i.code}|${i.coneId ?? ''}`;
  const have = new Map<string, number>();
  for (const i of current.issues) if (i.severity !== 'info') have.set(key(i), (have.get(key(i)) ?? 0) + 1);
  const out: Issue[] = [];
  for (const i of candidate.issues) {
    if (i.severity === 'info') continue;
    const n = have.get(key(i)) ?? 0;
    if (n > 0) have.set(key(i), n - 1);
    else out.push(i);
  }
  return out;
}

/** Indices of the segments that show a candidate: the line in, the arc, and the line out. */
export function ghostSegs(path: Path, turnIndex: number): { main: number[]; out: number[] } {
  const k = path.turns.reduce((acc, t, i) => (t.src === turnIndex ? i : acc), -1);
  const a = path.segs.findIndex((s) => s.kind === 'arc' && s.turn === k);
  if (a < 0) return { main: [], out: [] };
  const main = [a];
  if (path.segs[a - 1]?.kind === 'line') main.unshift(a - 1);
  const out = path.segs[a + 1]?.kind === 'line' ? [a + 1] : [];
  return { main, out };
}
