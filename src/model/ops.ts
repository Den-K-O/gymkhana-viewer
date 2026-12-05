/**
 * Pure track-editing operations. Every function returns a new Track (or the same object
 * when nothing changed) and never mutates its input.
 */
import { defaultGate } from './defaults';
import { newId, nextConeLabel } from './ids';
import type { Cone, Gate, Track, TrackParams, Turn } from './types';

export type GateKey = 'start' | 'finish';

/** Round to the nearest grid step. */
export function snap(value: number, step: number): number {
  if (!(step > 0)) return value;
  const r = Math.round(value / step) * step;
  return Math.abs(r) < 1e-12 ? 0 : +r.toFixed(6);
}

export function snapPoint(x: number, y: number, step: number, enabled: boolean): { x: number; y: number } {
  return enabled ? { x: snap(x, step), y: snap(y, step) } : { x, y };
}

export function findCone(track: Track, id: string): Cone | undefined {
  return track.cones.find((c) => c.id === id);
}

export function addCone(track: Track, x: number, y: number, label?: string): { track: Track; id: string } {
  const id = newId('c');
  const cone: Cone = { id, x, y, label: label ?? nextConeLabel(track) };
  return { track: { ...track, cones: [...track.cones, cone] }, id };
}

export function updateCone(track: Track, id: string, patch: Partial<Omit<Cone, 'id'>>): Track {
  let changed = false;
  const cones = track.cones.map((c) => {
    if (c.id !== id) return c;
    const next = { ...c, ...patch };
    changed = next.x !== c.x || next.y !== c.y || next.label !== c.label;
    return next;
  });
  return changed ? { ...track, cones } : track;
}

export const moveCone = (track: Track, id: string, x: number, y: number): Track => updateCone(track, id, { x, y });

/** Place a cone at an offset from a reference cone (how schemes are dimensioned). */
export function placeRelative(track: Track, id: string, refId: string, dx: number, dy: number): Track {
  const ref = findCone(track, refId);
  return ref ? moveCone(track, id, ref.x + dx, ref.y + dy) : track;
}

/**
 * Remove the turns matching `drop`, remapping repeat blocks and print splits to the
 * surviving indices. Repeat blocks that lose all their turns are removed.
 */
export function removeTurns(track: Track, drop: (t: Turn, i: number) => boolean): Track {
  const old = track.route.turns;
  const map: number[] = [];
  const turns: Turn[] = [];
  old.forEach((t, i) => {
    if (drop(t, i)) map.push(-1);
    else {
      map.push(turns.length);
      turns.push(t);
    }
  });
  if (turns.length === old.length) return track;

  const firstKept = (from: number, to: number) => {
    for (let i = from; i <= to; i++) if (map[i]! >= 0) return map[i]!;
    return -1;
  };
  const lastKept = (from: number, to: number) => {
    for (let i = to; i >= from; i--) if (map[i]! >= 0) return map[i]!;
    return -1;
  };
  const repeats = (track.route.repeats ?? [])
    .map((r) => ({ ...r, from: firstKept(r.from, r.to), to: lastKept(r.from, r.to) }))
    .filter((r) => r.from >= 0 && r.to >= r.from);
  const printSplits = track.route.printSplits
    ?.map((i) => (i < map.length ? lastKept(0, i) : -1))
    .filter((i, k, a) => i >= 0 && a.indexOf(i) === k);

  const route: Track['route'] = { turns };
  if (repeats.length) route.repeats = repeats;
  if (printSplits?.length) route.printSplits = printSplits;
  return { ...track, route };
}

/** Delete a cone and every turn around it. */
export function deleteCone(track: Track, id: string): Track {
  if (!findCone(track, id)) return track;
  const without = { ...track, cones: track.cones.filter((c) => c.id !== id) };
  return removeTurns(without, (t) => 'cone' in t.at && t.at.cone === id);
}

export function getGate(track: Track, key: GateKey): Gate | undefined {
  return key === 'start' ? track.start : track.finish;
}

export function updateGate(track: Track, key: GateKey, patch: Partial<Gate>): Track {
  const g = getGate(track, key);
  if (!g) return track;
  const next: Gate = { ...g, ...patch };
  if (next.type === 'line2') next.depth = 0;
  else if (g.type === 'line2' && next.depth === 0) next.depth = 3;
  if (next.type !== 'box6-lanes') delete next.startLane;
  else if (key === 'start' && !next.startLane) next.startLane = 'right';
  return key === 'start' ? { ...track, start: next } : { ...track, finish: next };
}

/**
 * Place a separate finish gate, the same type and size as the start. The rider enters a
 * finish through its front edge (against its axis), so by default the axis points back at
 * the course: towards the centroid of the cones (or the start gate), in 90° steps.
 */
export function placeFinish(track: Track, x: number, y: number, rotation?: number): Track {
  const { startLane: _ignored, ...rest } = track.start;
  const type = rest.type === 'box6-lanes' ? 'box4' : rest.type;
  return { ...track, finish: defaultGate({ ...rest, type, x, y, rotation: rotation ?? facingCourse(track, x, y) }) };
}

function facingCourse(track: Track, x: number, y: number): number {
  const pts = track.cones.length ? track.cones : [track.start];
  const tx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const ty = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  if (Math.hypot(tx - x, ty - y) < 1e-9) return -track.start.rotation;
  const q = Math.PI / 2;
  const a = Math.round(Math.atan2(ty - y, tx - x) / q) * q;
  return Math.abs(a) < 1e-12 ? 0 : a;
}

export function removeFinish(track: Track): Track {
  if (!track.finish) return track;
  const { finish: _gone, ...rest } = track;
  return rest;
}

export function setParams(track: Track, patch: Partial<TrackParams>): Track {
  return { ...track, params: { ...track.params, ...patch } };
}

export function rename(track: Track, name: string): Track {
  return name === track.name ? track : { ...track, name };
}
