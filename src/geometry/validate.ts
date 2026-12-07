/** Path validation (SPEC §4.3). Issues are advisory: they never block editing. */
import type { Track } from '../model/types';
import { finishTerminal, gateCones, gateFrame, startTerminal, type Terminal } from './gate';
import { polyline } from './sample';
import type { Path, Seg } from './types';
import { angleOf, dist, distPointSeg, dot, mod2pi, segIntersect, sub, type Vec } from './vec';

export const START_KINK_DEG = 30;
export const COURSE_MAX_WIDTH = 20;
export const COURSE_MAX_LENGTH = 40;

/** Shortest distance from point p to a path segment. */
export function distPointPathSeg(p: Vec, seg: Seg): number {
  if (seg.kind === 'line') return distPointSeg(p, seg.a, seg.b);
  const dc = dist(p, seg.c);
  if (seg.sweep >= Math.PI * 2 - 1e-12) return Math.abs(dc - seg.r);
  const ang = angleOf(sub(p, seg.c));
  const rel = seg.s > 0 ? mod2pi(ang - seg.a0) : mod2pi(seg.a0 - ang);
  if (rel <= seg.sweep) return Math.abs(dc - seg.r);
  const endA = seg.a0 + seg.s * seg.sweep;
  const e0 = { x: seg.c.x + seg.r * Math.cos(seg.a0), y: seg.c.y + seg.r * Math.sin(seg.a0) };
  const e1 = { x: seg.c.x + seg.r * Math.cos(endA), y: seg.c.y + seg.r * Math.sin(endA) };
  return Math.min(dist(p, e0), dist(p, e1));
}

/** First (or last) crossing of the polyline with a terminal's edge line; checks it falls inside the opening. */
function crossesOpening(pts: Vec[], term: Terminal, fromEnd: boolean): boolean {
  const [a, b] = term.edge;
  // Extend the edge line far beyond the gate to find where the path crosses it at all.
  const ab = sub(b, a);
  const L = Math.hypot(ab.x, ab.y) || 1;
  const ux = ab.x / L;
  const uy = ab.y / L;
  const far = 1e3;
  const A = { x: a.x - ux * far, y: a.y - uy * far };
  const B = { x: b.x + ux * far, y: b.y + uy * far };
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const j = fromEnd ? n - 2 - i : i;
    const hit = segIntersect(pts[j]!, pts[j + 1]!, A, B);
    if (hit) {
      const along = hit.u * (2 * far + L) - far; // distance from `a` along the edge
      return along >= -1e-9 && along <= L + 1e-9;
    }
  }
  return false;
}

export function validatePath(track: Track, path: Path): void {
  const { issues } = path;
  const p = track.params;
  const c = p.coneClearance;

  // Cone hits: course cones only (gate openings are checked separately).
  for (const cone of track.cones) {
    const cp = { x: cone.x, y: cone.y };
    for (let i = 0; i < path.segs.length; i++) {
      const d = distPointPathSeg(cp, path.segs[i]!);
      if (d < c - 1e-6) {
        issues.push({
          code: 'CONE_HIT',
          severity: 'warn',
          seg: i,
          coneId: cone.id,
          args: { d, cone: cone.label ?? cone.id, c },
          message: `Path passes ${d.toFixed(2)} m from cone ${cone.label ?? cone.id} (clearance ${c} m).`,
        });
        break;
      }
    }
  }

  if (p.turnRadius < p.bikeMinRadius)
    issues.push({ code: 'R_BELOW_BIKE_MIN', severity: 'info', args: { r: p.turnRadius, min: p.bikeMinRadius }, message: `R ${p.turnRadius} m is below the bike's minimum radius ${p.bikeMinRadius} m.` });

  // Course size, measured in the start gate's frame.
  const f = gateFrame(track.start);
  const pts: Vec[] = [
    ...track.cones.map((k) => ({ x: k.x, y: k.y })),
    ...gateCones(track.start),
    ...(track.finish ? gateCones(track.finish) : []),
  ];
  if (pts.length) {
    const xs = pts.map((q) => dot(sub(q, f.origin), f.right));
    const ys = pts.map((q) => dot(sub(q, f.origin), f.axis));
    const w = Math.max(...xs) - Math.min(...xs);
    const l = Math.max(...ys) - Math.min(...ys);
    if (w >= COURSE_MAX_WIDTH || l >= COURSE_MAX_LENGTH)
      issues.push({ code: 'OUT_OF_BOUNDS', severity: 'info', args: { w, l, maxW: COURSE_MAX_WIDTH, maxL: COURSE_MAX_LENGTH }, message: `Course is ${w.toFixed(1)} × ${l.toFixed(1)} m (International GP limit < ${COURSE_MAX_WIDTH} × ${COURSE_MAX_LENGTH} m).` });
  }

  if (path.closed || path.segs.length === 0) return;

  const start = startTerminal(track);
  const finish = finishTerminal(track);
  const first = path.segs[0]!;
  const dir0 = first.kind === 'line' ? first.dir : { x: -Math.sin(first.a0) * first.s, y: Math.cos(first.a0) * first.s };
  const kink = (Math.acos(Math.max(-1, Math.min(1, dot(dir0, start.axis)))) * 180) / Math.PI;
  if (kink > START_KINK_DEG)
    issues.push({ code: 'START_KINK', severity: 'warn', seg: 0, args: { deg: kink }, message: `The start line leaves the gate ${kink.toFixed(0)}° off its axis.` });

  const poly = polyline(path, 0.05);
  if (!crossesOpening(poly, start, false))
    issues.push({ code: 'START_EXIT', severity: 'warn', message: 'The path does not leave the start gate through its front opening.' });
  if (!crossesOpening(poly, finish, true))
    issues.push({ code: 'FINISH_ENTRY', severity: 'warn', message: 'The path does not enter the finish gate through its front opening.' });
}
