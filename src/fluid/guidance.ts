/**
 * Guidance-field fluid line: a fast approximate line used as the optimiser's warm start
 * (solver.ts) for f ≤ 0.5. Too unreliable on its own at high f (loops, missed finishes).
 *
 * The bike is integrated forward along the path. Only one turn is "active" at a time; its
 * field steers the bike onto the turn's circle (the resolved centre of the f = 0 path,
 * radius R) in the turn's direction: outside the circle it aims along the tangent line,
 * inside it follows an orbit vector field. When the active turn has swept its angle
 * (including extra laps) the next turn takes over; after the last turn the field aims at
 * the finish point.
 *
 * The steering command is curvature: feed-forward from the field plus a proportional
 * correction, clamped to |κ| ≤ 1/R and rate-limited to |dκ/ds| ≤ σ. The rate limit is the
 * roll-rate limit; fluidity sets it: f = 0 → κ may change over 0.1 m (near-geometric),
 * f = 1 → over 4 m (long flowing transitions). Every step is an exact circular arc, so the
 * result is ordinary line/arc segments.
 *
 * Nothing guarantees clearance or hitting the finish exactly; both are validated and
 * reported.
 */
import { finishTerminal, startTerminal } from '../geometry/gate';
import { buildPath } from '../geometry/route';
import type { ArcSeg, IssueCode, LineSeg, Path, Seg } from '../geometry/types';
import { validatePath } from '../geometry/validate';
import { angleOf, wrapPi, type Vec } from '../geometry/vec';
import type { Track } from '../model/types';

const TWO_PI = Math.PI * 2;
const VALIDATE_CODES: IssueCode[] = ['CONE_HIT', 'START_KINK', 'START_EXIT', 'FINISH_ENTRY', 'OUT_OF_BOUNDS', 'R_BELOW_BIKE_MIN'];

export interface GuidanceOptions {
  ds?: number;
  /** Heading-error gain, 1/m per radian. */
  gain?: number;
}

export interface GuidanceResult {
  path: Path;
  /** Distance from the end of the path to the finish point, metres. */
  finishError: number;
  ok: boolean;
  /** Arc length at which each turn k ≥ 1 took over from turn k − 1. */
  handover: number[];
}

/** Transition length (metres over which κ may swing by 1/R) for fluidity f. */
export const transitionLength = (f: number) => 0.1 * Math.pow(40, Math.max(0, Math.min(1, f)));

export function guidancePath(track: Track, f: number, o: GuidanceOptions = {}): GuidanceResult {
  const geo = buildPath(track);
  if (geo.turns.length === 0 || geo.issues.some((i) => i.severity === 'error')) return { path: geo, finishError: 0, ok: true, handover: [] };
  const ds = o.ds ?? 0.05;
  const gain = o.gain ?? 4;
  const R = track.params.turnRadius;
  const Kmax = 1 / R;
  const Lt = transitionLength(f);
  const sigma = Kmax / Lt;
  const st = startTerminal(track);
  const fin = finishTerminal(track).point;

  // Per turn: centre, radius, direction and the angle it must sweep (from the f = 0 arc).
  const arcs = geo.segs.filter((s): s is ArcSeg => s.kind === 'arc');
  const targets = geo.turns.map((t, k) => {
    const arc = arcs.find((a) => a.turn === k)!;
    return { c: t.centre, rho: R, lam: t.s as number, exitAngle: arc.a0 + arc.s * arc.baseSweep, laps: t.extraLaps };
  });

  /** Desired course for turn k at P: tangent approach outside the circle, orbit field inside. */
  const course = (k: number, P: Vec): number => {
    const t = targets[k]!;
    const dx = P.x - t.c.x;
    const dy = P.y - t.c.y;
    const d = Math.hypot(dx, dy);
    if (d > t.rho) return Math.atan2(-dy, -dx) - t.lam * Math.asin(t.rho / d);
    return Math.atan2(dy, dx) + t.lam * (Math.PI / 2 + Math.atan((3 * (d - t.rho)) / t.rho));
  };
  const finCourse = (P: Vec) => Math.atan2(fin.y - P.y, fin.x - P.x);

  let P: Vec = { ...st.point };
  let th = angleOf(st.axis);
  let kappa = 0;
  let k = 0;
  let swept = 0;
  let prevAng = 0;
  let need = 0;
  const handover: number[] = [];
  let sNow = 0;
  const activate = (i: number) => {
    k = i;
    if (i > 0) handover.push(sNow);
    if (k >= targets.length) return;
    const t = targets[k]!;
    prevAng = Math.atan2(P.y - t.c.y, P.x - t.c.x);
    swept = 0;
    // Angle from here to the f = 0 exit point in the turn direction, plus laps.
    let a = t.lam * (t.exitAngle - prevAng);
    a = ((a % TWO_PI) + TWO_PI) % TWO_PI;
    need = a + TWO_PI * t.laps;
  };
  activate(0);

  const ks: number[] = [];
  const pts: Vec[] = [P];
  const ths: number[] = [th];
  const turnOf: number[] = [];
  const maxSteps = Math.ceil((3 * geo.length) / ds) + 2000;
  let finished = false;
  for (let step = 0; step < maxSteps; step++) {
    const u = { x: Math.cos(th), y: Math.sin(th) };
    let chi: number;
    let ff: number;
    if (k < targets.length) {
      chi = course(k, P);
      const ahead = course(k, { x: P.x + ds * u.x, y: P.y + ds * u.y });
      ff = wrapPi(ahead - chi) / ds;
    } else {
      chi = finCourse(P);
      ff = wrapPi(finCourse({ x: P.x + ds * u.x, y: P.y + ds * u.y }) - chi) / ds;
      const dF = Math.hypot(fin.x - P.x, fin.y - P.y);
      if (dF < ds || (dF < 1.5 && (fin.x - P.x) * u.x + (fin.y - P.y) * u.y <= 0)) {
        finished = true;
        break;
      }
    }
    const cmd = Math.max(-Kmax, Math.min(Kmax, ff + gain * wrapPi(chi - th)));
    kappa += Math.max(-sigma * ds, Math.min(sigma * ds, cmd - kappa));
    // Exact arc step.
    const half = (kappa * ds) / 2;
    const chord = Math.abs(half) < 1e-9 ? ds : (2 * Math.sin(half)) / kappa;
    P = { x: P.x + chord * Math.cos(th + half), y: P.y + chord * Math.sin(th + half) };
    th += kappa * ds;
    sNow += ds;
    ks.push(kappa);
    pts.push(P);
    ths.push(th);
    turnOf.push(Math.min(k, targets.length - 1));

    if (k < targets.length) {
      const t = targets[k]!;
      const ang = Math.atan2(P.y - t.c.y, P.x - t.c.x);
      swept += t.lam * wrapPi(ang - prevAng);
      prevAng = ang;
      // Hand over early by half a transition so the blend is centred on the f = 0 exit.
      if (swept >= need - Lt / 2 / t.rho) activate(k + 1);
    }
  }

  const segs: Seg[] = [];
  for (let i = 0; i < ks.length; i++) {
    const kk = ks[i]!;
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const last = segs[segs.length - 1];
    if (Math.abs(kk) < 1e-9) {
      if (last?.kind === 'line') {
        last.b = b;
        last.len += ds;
      } else segs.push({ kind: 'line', a, b, dir: { x: Math.cos(ths[i]!), y: Math.sin(ths[i]!) }, len: ds, valid: true } satisfies LineSeg);
      continue;
    }
    const s = kk > 0 ? 1 : -1;
    const r = 1 / Math.abs(kk);
    if (last?.kind === 'arc' && Math.abs(1 / last.r - Math.abs(kk)) < 1e-12 && last.s === s && last.turn === turnOf[i]) {
      last.sweep += ds * Math.abs(kk);
      last.baseSweep = last.sweep;
      last.len += ds;
      continue;
    }
    const c = { x: a.x - s * r * Math.sin(ths[i]!), y: a.y + s * r * Math.cos(ths[i]!) };
    segs.push({ kind: 'arc', c, r, s, a0: Math.atan2(a.y - c.y, a.x - c.x), sweep: ds * Math.abs(kk), baseSweep: ds * Math.abs(kk), len: ds, turn: turnOf[i]! });
  }
  const path: Path = { segs, length: ks.length * ds, turns: geo.turns, issues: geo.issues.filter((i) => !VALIDATE_CODES.includes(i.code)), closed: false, r: R };
  validatePath(track, path);
  const end = pts[pts.length - 1]!;
  const finishError = Math.hypot(end.x - fin.x, end.y - fin.y);
  return { path, finishError, ok: finished, handover };
}
