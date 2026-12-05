/** Geometric hit-testing in world coordinates (no DOM involvement, so it is unit-testable). */
import { gateFrame, gateToWorld } from '../geometry/gate';
import { dist, dot, sub, type Vec } from '../geometry/vec';
import type { GateKey } from '../model/ops';
import type { Gate, Track } from '../model/types';
import type { Path } from '../geometry/types';
import { distPointPathSeg } from '../geometry/validate';

export type Hit = { kind: 'cone'; id: string } | { kind: 'gateRotate'; key: GateKey } | { kind: 'gate'; key: GateKey } | null;

/** Distance of the rotation handle in front of the gate's front edge, metres. */
export const ROTATE_HANDLE_DIST = 1.2;

export function rotateHandle(g: Gate): Vec {
  return gateToWorld(g, 0, ROTATE_HANDLE_DIST);
}

/** Is p on the gate (inside its box, or on its line for 'line2'), within tolerance tol? */
export function onGate(g: Gate, p: Vec, tol: number): boolean {
  const f = gateFrame(g);
  const d = sub(p, f.origin);
  const lx = dot(d, f.right);
  const ly = dot(d, f.axis);
  const half = g.width / 2 + tol;
  if (Math.abs(lx) > half) return false;
  if (g.type === 'line2') return Math.abs(ly) <= tol;
  return ly <= tol && ly >= -g.depth - tol;
}

/**
 * What is under point p? Priority: rotation handle of the selected gate, then the nearest
 * cone, then gates (finish before start, as it is usually placed on top).
 * `tol` is the pick tolerance in metres (a few screen pixels converted to world units).
 */
export function hitTest(track: Track, p: Vec, tol: number, selectedGate?: GateKey): Hit {
  if (selectedGate) {
    const g = selectedGate === 'start' ? track.start : track.finish;
    if (g && dist(rotateHandle(g), p) <= tol * 1.5) return { kind: 'gateRotate', key: selectedGate };
  }
  let best: { id: string; d: number } | null = null;
  for (const c of track.cones) {
    const d = dist(c, p);
    if (d <= Math.max(tol, 0.25) && (!best || d < best.d)) best = { id: c.id, d };
  }
  if (best) return { kind: 'cone', id: best.id };
  if (track.finish && onGate(track.finish, p, tol)) return { kind: 'gate', key: 'finish' };
  if (onGate(track.start, p, tol)) return { kind: 'gate', key: 'start' };
  return null;
}

/** route.turns index of the turn whose arc passes within tol of p (nearest wins), or null. */
export function hitTurnArc(path: Path, p: Vec, tol: number): number | null {
  let best: { src: number; d: number } | null = null;
  for (const s of path.segs) {
    if (s.kind !== 'arc') continue;
    const d = distPointPathSeg(p, s);
    const t = path.turns[s.turn];
    if (t && d <= tol && (!best || d < best.d)) best = { src: t.src, d };
  }
  return best ? best.src : null;
}

export function hitPivot(track: Track, p: Vec, tol: number): string | null {
  let best: { id: string; d: number } | null = null;
  for (const q of track.pivots) {
    const d = dist(q, p);
    if (d <= Math.max(tol, 0.2) && (!best || d < best.d)) best = { id: q.id, d };
  }
  return best ? best.id : null;
}
