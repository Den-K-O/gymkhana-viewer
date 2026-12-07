/**
 * Track → geometric path (SPEC §4.1): turn circles of radius R joined by tangents.
 * This is the analytic f = 0 path. The fluidity solver (§4.7) starts from it.
 */
import type { Track, Turn } from '../model/types';
import { finishTerminal, startTerminal } from './gate';
import { circleToCircle, circleToPoint, pointToCircle, type Tangent } from './tangents';
import type { ArcSeg, Issue, Path, ResolvedTurn, Seg } from './types';
import { validatePath } from './validate';
import { add, angleOf, fromAngle, mod2pi, norm, rot90, scale, sub, TAU, wrapPi, type Vec } from './vec';

export interface BuildOptions {
  /** Treat the turn list as a closed loop with no gates (used by tests and lap analysis). */
  closed?: boolean;
  /** Skip validation (used internally by iterative solvers). */
  skipValidation?: boolean;
}

const SWEEP_EPS = 1e-9;
const NEWTON_MAX_ITER = 30;
const NEWTON_TOL = 1e-13;
const NEWTON_ACCEPT = 1e-9;
const FD_STEP = 1e-7;

/** Expand repeat blocks, resolve references and merge consecutive same-centre, same-direction turns. */
export function expandTurns(track: Track, issues: Issue[]): ResolvedTurn[] {
  const src = track.route.turns;
  const repeats = [...(track.route.repeats ?? [])]
    .filter((r) => r.times >= 1 && r.from >= 0 && r.to < src.length && r.from <= r.to)
    .sort((a, b) => a.from - b.from);

  const order: number[] = [];
  let i = 0;
  let ri = 0;
  while (i < src.length) {
    while (ri < repeats.length && repeats[ri]!.from < i) ri++;
    const rep = repeats[ri];
    if (rep && rep.from === i) {
      for (let k = 0; k < rep.times; k++) for (let j = rep.from; j <= rep.to; j++) order.push(j);
      i = rep.to + 1;
      ri++;
    } else {
      order.push(i++);
    }
  }

  const coneById = new Map(track.cones.map((c) => [c.id, c]));
  const pivotById = new Map(track.pivots.map((p) => [p.id, p]));
  const out: ResolvedTurn[] = [];
  for (const idx of order) {
    const t: Turn = src[idx]!;
    let anchor: Vec | undefined;
    let mode: ResolvedTurn['mode'];
    if ('cone' in t.at) {
      const c = coneById.get(t.at.cone);
      anchor = c && { x: c.x, y: c.y };
      mode = t.centre ?? track.params.defaultCentre;
    } else {
      const p = pivotById.get(t.at.pivot);
      anchor = p && { x: p.x, y: p.y };
      mode = 'pivot';
    }
    if (!anchor) {
      issues.push({ code: 'MISSING_REF', severity: 'error', args: { n: idx + 1 }, message: `Turn ${idx + 1} refers to a missing cone or pivot.` });
      continue;
    }
    const prev = out[out.length - 1];
    const sameAt =
      prev &&
      (('cone' in prev.at && 'cone' in t.at && prev.at.cone === t.at.cone) ||
        ('pivot' in prev.at && 'pivot' in t.at && prev.at.pivot === t.at.pivot));
    if (prev && sameAt && prev.dir === t.dir) {
      prev.extraLaps += 1 + Math.max(0, t.extraLaps);
      continue;
    }
    out.push({
      src: idx,
      at: t.at,
      dir: t.dir,
      s: t.dir === 'L' ? 1 : -1,
      extraLaps: Math.max(0, Math.floor(t.extraLaps)),
      mode,
      anchor,
      pinned: mode === 'graze' ? t.offsetAngle : undefined,
      centre: anchor,
    });
  }
  return out;
}

interface Chain {
  /** tangents[k] enters turn k; the final open-path tangent (to the finish) is tangents[n]. */
  tangents: Tangent[];
  /** Arc start angle and unsigned base sweep per turn. */
  phiIn: number[];
  base: number[];
}

/**
 * Tangents and arcs for given centres. With `refBase`, each base sweep is taken on the branch
 * (b or b − 2π) closest to the reference, so sweeps vary continuously during solves and may
 * go negative (meaning the line no longer bends round that turn).
 */
function computeChain(turns: ResolvedTurn[], centres: Vec[], r: number, start: Vec, finish: Vec, closed: boolean, refBase?: number[]): Chain {
  const n = turns.length;
  const tangents: Tangent[] = [];
  if (closed) {
    for (let k = 0; k < n; k++) {
      const p = (k - 1 + n) % n;
      tangents.push(circleToCircle(centres[p]!, turns[p]!.s, centres[k]!, turns[k]!.s, r));
    }
  } else {
    tangents.push(pointToCircle(start, centres[0]!, turns[0]!.s, r));
    for (let k = 1; k < n; k++) tangents.push(circleToCircle(centres[k - 1]!, turns[k - 1]!.s, centres[k]!, turns[k]!.s, r));
    tangents.push(circleToPoint(centres[n - 1]!, turns[n - 1]!.s, finish, r));
  }
  const phiIn: number[] = [];
  const base: number[] = [];
  for (let k = 0; k < n; k++) {
    const tin = tangents[k]!;
    const tout = closed ? tangents[(k + 1) % n]! : tangents[k + 1]!;
    const s = turns[k]!.s;
    // Radius vector at a point with travel direction t is −s·rot90(t).
    const a0 = angleOf(scale(rot90(tin.dir), -s));
    const a1 = angleOf(scale(rot90(tout.dir), -s));
    let b = s > 0 ? mod2pi(a1 - a0) : mod2pi(a0 - a1);
    const ref = refBase?.[k];
    if (ref !== undefined) {
      if (Math.abs(b - TAU - ref) < Math.abs(b - ref)) b -= TAU;
    } else if (b > TAU - SWEEP_EPS) b = 0;
    phiIn.push(a0);
    base.push(b);
  }
  return { tangents, phiIn, base };
}

/** Unit vector from the turn centre to the arc midpoint (ignoring extra laps). */
function midNormal(chain: Chain, k: number, s: number): Vec {
  return fromAngle(chain.phiIn[k]! + (s * chain.base[k]!) / 2);
}

/** Solve A·x = b by Gaussian elimination with partial pivoting; null if singular. */
function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[piv]![col]!)) piv = r;
    if (Math.abs(M[piv]![col]!) < 1e-14) return null;
    [M[col], M[piv]] = [M[piv]!, M[col]!];
    const pr = M[col]!;
    for (let r = col + 1; r < n; r++) {
      const row = M[r]!;
      const f = row[col]! / pr[col]!;
      if (f === 0) continue;
      for (let k = col; k <= n; k++) row[k]! -= f * pr[k]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    const row = M[r]!;
    let acc = row[n]!;
    for (let k = r + 1; k < n; k++) acc -= row[k]! * x[k]!;
    x[r] = acc / row[r]!;
  }
  return x;
}

const maxAbs = (a: number[]) => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

/**
 * Resolve graze centres by the apex rule: the cone touches the arc at its midpoint.
 * Unknowns are the directions θ_k (cone → centre) of the free graze turns. The residual
 * is the angle between θ_k and the apex direction the resulting chain implies. Solved by
 * Newton's method with a finite-difference Jacobian and a backtracking line search, with
 * continuation of the radius from c (≡ cone mode, exact seed) up to R in adaptive steps.
 * `clear[k]` is turn k's graze distance (cone to arc), c unless widened (widenGraze): the
 * centre ends up R − clear[k] from the cone, and the offset grows with the radius on the way.
 */
function resolveGraze(
  turns: ResolvedTurn[],
  R: number,
  c: number,
  start: Vec,
  finish: Vec,
  closed: boolean,
  issues: Issue[],
  held = new Map<number, number>(),
  clear: number[] = turns.map(() => c),
): void {
  const free = turns.map((t, k) => t.mode === 'graze' && t.pinned === undefined && !held.has(k));
  if (!turns.some((t) => t.mode === 'graze')) return;
  const idx = free.flatMap((f, k) => (f ? [k] : []));
  const theta = turns.map((t, k) => t.pinned ?? held.get(k) ?? 0);

  // Centre offset of turn k at radius r: 0 at r = c (on the cone), R − clear[k] at r = R.
  const span = R - c;
  const offAt = (k: number, r: number) => (span > 1e-12 ? ((r - c) / span) * (R - clear[k]!) : 0);
  const centresAt = (th: number[], r: number) =>
    turns.map((t, k) => (t.mode === 'graze' ? add(t.anchor, scale(fromAngle(th[k]!), offAt(k, r))) : t.anchor));
  let refBase: number[] | undefined;
  const chainAt = (th: number[], r: number) => computeChain(turns, centresAt(th, r), r, start, finish, closed, refBase);
  const apexAngles = (th: number[], r: number) => {
    const ch = chainAt(th, r);
    return idx.map((k) => angleOf(scale(midNormal(ch, k, turns[k]!.s), -1)));
  };
  const residual = (th: number[], r: number) => {
    const a = apexAngles(th, r);
    return idx.map((k, i) => wrapPi(a[i]! - th[k]!));
  };

  // Seed: at radius c the centres sit on the anchors, so the apex directions are exact.
  apexAngles(theta, c).forEach((a, i) => (theta[idx[i]!] = a));
  refBase = chainAt(theta, c).base;
  const seedBase = refBase;

  // Turn k's residual depends only on the centres of turns k−1, k, k+1, so the Jacobian is
  // tridiagonal (cyclic when closed). Columns ≥ 3 turns apart are perturbed together, which
  // needs 3 residual evaluations instead of one per turn. Small closed loops whose length is
  // not a multiple of 3 fall back to one column at a time.
  const n = turns.length;
  const pos = new Map(idx.map((k, i) => [k, i]));
  const colours = closed && n % 3 !== 0 ? idx.length : 3;
  const colourOf = (k: number) => (colours === 3 ? k % 3 : pos.get(k)!);
  const jacobian = (F: number[], r: number): number[][] => {
    const J: number[][] = idx.map(() => new Array<number>(idx.length).fill(0));
    for (let col = 0; col < colours; col++) {
      const group = idx.filter((k) => colourOf(k) === col);
      if (!group.length) continue;
      group.forEach((k) => (theta[k] = theta[k]! + FD_STEP));
      const Fp = residual(theta, r);
      group.forEach((k) => (theta[k] = theta[k]! - FD_STEP));
      for (const k of group) {
        const j = pos.get(k)!;
        const rows = colours === 3 ? [k - 1, k, k + 1].map((t) => (closed ? (t + n) % n : t)) : idx;
        for (const t of rows) {
          const i = pos.get(t);
          if (i !== undefined) J[i]![j] = wrapPi(Fp[i]! - F[i]!) / FD_STEP;
        }
      }
    }
    return J;
  };

  const newton = (r: number): boolean => {
    let F = residual(theta, r);
    let norm0 = maxAbs(F);
    for (let it = 0; it < NEWTON_MAX_ITER; it++) {
      if (norm0 < NEWTON_TOL) return true;
      const J = jacobian(F, r);
      const d = solveLinear(J, F.map((x) => -x));
      if (!d) return false;
      const base = idx.map((k) => theta[k]!);
      let alpha = 1;
      let improved = false;
      for (let ls = 0; ls < 30; ls++) {
        idx.forEach((k, i) => (theta[k] = base[i]! + alpha * d[i]!));
        const Fn = residual(theta, r);
        const nn = maxAbs(Fn);
        if (nn < norm0) {
          F = Fn;
          norm0 = nn;
          improved = true;
          break;
        }
        alpha /= 2;
      }
      if (!improved) {
        idx.forEach((k, i) => (theta[k] = base[i]!));
        return norm0 < NEWTON_ACCEPT;
      }
    }
    return norm0 < NEWTON_ACCEPT;
  };

  let ok = idx.length === 0;
  if (!ok) {
    let r0 = c;
    let step = (R - c) / 4;
    const minStep = (R - c) / 1024;
    ok = true;
    while (r0 < R - 1e-12) {
      const r1 = Math.min(R, r0 + step);
      const saved = [...theta];
      if (newton(r1)) {
        r0 = r1;
        step *= 1.5;
        refBase = chainAt(theta, r1).base;
      } else {
        theta.splice(0, theta.length, ...saved);
        step /= 2;
        if (step < minStep) {
          ok = false;
          break;
        }
      }
    }
  }

  // A negative tracked sweep means the line no longer bends round that cone. Only those
  // turns fall back to cone-centred; the others are solved again without them. (Typical
  // case: the last turn loops back to a finish behind, its apex is on the far side, and
  // the turn before it no longer needs to bend.)
  const negative = ok && refBase ? idx.filter((k) => refBase![k]! < -SWEEP_EPS) : [];
  if (!ok || negative.length) {
    // Retry with fewer graze turns. First the loops longer than half a turn: touching the
    // cone at the middle of a U-turn (e.g. the last cone before a finish behind) pulls the
    // circle back onto the previous turn. Then the turns that no longer bend.
    const loops = idx.filter((k) => seedBase[k]! > Math.PI);
    const drop = loops.length && loops.length < idx.length ? loops : negative.length && negative.length < idx.length ? negative : [];
    if (drop.length) {
      for (const k of drop) {
        turns[k]!.mode = 'cone';
        const why = loops.length ? 'a loop this long cannot graze here' : 'the graze line does not bend round this cone';
        issues.push({ code: 'GRAZE_FALLBACK', severity: 'warn', turn: k, args: { why: loops.length ? 'loop' : 'bend' }, message: `Turn ${k + 1}: ${why}; using the cone as centre.` });
      }
      resolveGraze(turns, R, c, start, finish, closed, issues, held, clear);
      return;
    }
    ok = false;
  }
  if (!ok) {
    idx.forEach((k) => {
      turns[k]!.mode = 'cone';
      issues.push({ code: 'GRAZE_FALLBACK', severity: 'warn', turn: k, args: { why: 'converge' }, message: `Turn ${k + 1}: graze line did not converge; using the cone as centre.` });
    });
  }
  turns.forEach((t, k) => {
    if (t.mode === 'graze') {
      const u = fromAngle(theta[k]!);
      t.centre = add(t.anchor, scale(u, R - clear[k]!));
      t.touch = sub(t.anchor, scale(u, clear[k]!));
      t.graze = clear[k]!;
    }
  });
}

/** Every tangent exists and every turn bends its own way (base sweep > 0). */
function chainValid(ch: Chain): boolean {
  return ch.tangents.every((t) => t.valid) && ch.base.every((b) => b > 1e-6);
}

function segDist(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L2 = dx * dx + dy * dy;
  const u = L2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0;
  return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
}

/**
 * Turns that wanted graze but fell back to cone-centred (typically a U-turn, where the
 * apex rule fails): graze them anyway at the direction that gives the shortest valid line
 * (tangents exist, every turn still bends, other cones stay ≥ c away), then re-solve the
 * other graze turns with that one held. Kept only if nothing gets worse.
 */
function graftGraze(turns: ResolvedTurn[], want: boolean[], cones: Vec[], R: number, c: number, start: Vec, finish: Vec, closed: boolean, issues: Issue[]): Map<number, number> {
  const off = R - c;
  const held = new Map<number, number>();
  const n = turns.length;
  const bestAngle = (k: number): number | null => {
    const t = turns[k]!;
    const centres = turns.map((q) => q.centre);
    const others = cones.filter((p) => Math.hypot(p.x - t.anchor.x, p.y - t.anchor.y) > 1e-9);
    /** Other cones closer than c to the turn's arc or its two lines. */
    const conflicts = (ch: Chain): number[] => {
      const tin = ch.tangents[k]!;
      const tout = closed ? ch.tangents[(k + 1) % n]! : ch.tangents[k + 1]!;
      const sweep = t.extraLaps > 0 ? TAU : Math.max(0, ch.base[k]!);
      return others.flatMap((p, j) => {
        if (segDist(p, tin.from, tin.to) < c - 1e-6 || segDist(p, tout.from, tout.to) < c - 1e-6) return [j];
        for (let q = 0; q <= 48; q++) {
          const a = ch.phiIn[k]! + (t.s * sweep * q) / 48;
          if (Math.hypot(centres[k]!.x + R * Math.cos(a) - p.x, centres[k]!.y + R * Math.sin(a) - p.y) < c - 1e-6) return [j];
        }
        return [];
      });
    };
    // Conflicts the fallback line already has (e.g. a return line through the slalom) are
    // allowed; a graze direction must not add new ones.
    const baseline = new Set(conflicts(computeChain(turns, centres, R, start, finish, closed)));
    let best: { th: number; len: number } | null = null;
    const STEPS = 180;
    for (let i = 0; i < STEPS; i++) {
      const th = (TAU * i) / STEPS;
      centres[k] = add(t.anchor, scale(fromAngle(th), off));
      const ch = computeChain(turns, centres, R, start, finish, closed);
      if (!chainValid(ch)) continue;
      let len = 0;
      ch.tangents.forEach((q) => (len += q.length));
      ch.base.forEach((b, j) => (len += R * (b + TAU * turns[j]!.extraLaps)));
      if (best && len >= best.len) continue;
      if (conflicts(ch).every((j) => baseline.has(j))) best = { th, len };
    }
    centres[k] = t.centre;
    return best ? best.th : null;
  };
  const grazeCount = () => turns.filter((t) => t.mode === 'graze').length;

  for (let round = 0; round < 2; round++) {
    const fallen = turns.flatMap((t, k) => (want[k] && t.mode === 'cone' && !held.has(k) ? [k] : []));
    if (!fallen.length) break;
    let changed = false;
    for (const k of fallen) {
      const th = bestAngle(k);
      if (th === null) continue;
      // Graze it at that direction; the other turns keep their centres.
      const t = turns[k]!;
      const u = fromAngle(th);
      t.mode = 'graze';
      t.centre = add(t.anchor, scale(u, off));
      t.touch = sub(t.anchor, scale(u, c));
      t.graze = c;
      held.set(k, th);
      changed = true;
      const i = issues.findIndex((q) => q.code === 'GRAZE_FALLBACK' && q.turn === k);
      if (i >= 0) issues.splice(i, 1);
    }
    if (!changed) break;
    // Re-solve the other graze turns around the held ones; keep it only if no turn is lost.
    const snapshot = turns.map((t) => ({ mode: t.mode, centre: t.centre, touch: t.touch, graze: t.graze }));
    const before = grazeCount();
    const scratch: Issue[] = [];
    turns.forEach((t, k) => {
      if (want[k] && !held.has(k)) t.mode = 'graze';
    });
    resolveGraze(turns, R, c, start, finish, closed, scratch, held);
    const ch = computeChain(turns, turns.map((t) => t.centre), R, start, finish, closed);
    if (grazeCount() < before || !chainValid(ch)) turns.forEach((t, k) => Object.assign(t, snapshot[k]));
    else {
      const kept = issues.filter((i) => i.code !== 'GRAZE_FALLBACK');
      issues.length = 0;
      issues.push(...kept, ...scratch.filter((i) => i.code === 'GRAZE_FALLBACK'));
    }
  }
  // Only the grafts that survived (a rejected re-solve restores the cone).
  for (const k of [...held.keys()]) if (turns[k]!.mode !== 'graze') held.delete(k);
  return held;
}

/** Graze distances tried, as fractions of the way from c to R (R itself is cone-centred). */
const WIDEN_STEPS = [0.25, 0.5, 0.75];
/** Bisection steps for a pinned turn's graze distance: (R − c) / 16 resolution. */
const PIN_BISECT = 4;

/**
 * Last resort for auto graze turns that still fell back to the cone: their graze distance is
 * raised from c towards R (a centre closer to the cone) step by step, re-solving the other
 * graze turns each time; a step is kept when it grazes more turns or leaves fewer missing
 * tangents, and makes neither worse.
 */
function widenGraze(
  turns: ResolvedTurn[],
  want: boolean[],
  grafted: Map<number, number>,
  R: number,
  c: number,
  start: Vec,
  finish: Vec,
  closed: boolean,
  issues: Issue[],
): void {
  if (R - c < 1e-9) return;
  const n = turns.length;
  const clear = turns.map((t) => t.graze ?? c);
  const missing = (ch: Chain) => ch.tangents.flatMap((t, i) => (t.valid ? [] : [i]));
  const grazeCount = () => turns.filter((t) => t.mode === 'graze').length;
  const chainNow = () => computeChain(turns, turns.map((t) => t.centre), R, start, finish, closed);

  for (const f of WIDEN_STEPS) {
    const bad = missing(chainNow());
    const targets = turns.flatMap((t, k) => (want[k] && t.mode === 'cone' ? [k] : []));
    if (!targets.length) return;
    const g = c + f * (R - c);
    const snapshot = turns.map((t) => ({ mode: t.mode, centre: t.centre, touch: t.touch, graze: t.graze }));
    const clearBefore = [...clear];
    const before = grazeCount();
    // Grafted turns keep their direction (the apex rule failed there).
    const held = new Map([...grafted].filter(([k]) => turns[k]!.mode === 'graze' && !targets.includes(k)));
    for (const k of targets) {
      clear[k] = Math.max(clear[k]!, g);
      turns[k]!.mode = 'graze';
    }
    const scratch: Issue[] = [];
    resolveGraze(turns, R, c, start, finish, closed, scratch, held, clear);
    const after = grazeCount();
    const badAfter = missing(chainNow()).length;
    const better = (after > before && badAfter <= bad.length) || (badAfter < bad.length && after >= before);
    if (!better) {
      turns.forEach((t, k) => Object.assign(t, snapshot[k]));
      clear.splice(0, n, ...clearBefore);
      continue; // the fallen turns get the next step
    }
    const kept = issues.filter((q) => q.code !== 'GRAZE_FALLBACK' && q.code !== 'GRAZE_WIDENED');
    issues.length = 0;
    issues.push(...kept, ...scratch.filter((q) => q.code === 'GRAZE_FALLBACK'));
  }
}

function reportWidened(turns: ResolvedTurn[], c: number, issues: Issue[]): void {
  turns.forEach((t, k) => {
    if (t.mode === 'graze' && t.graze !== undefined && t.graze > c + 1e-9)
      issues.push({
        code: 'GRAZE_WIDENED',
        severity: 'info',
        turn: k,
        args: { g: t.graze, c },
        message: `Turn ${k + 1}: grazing ${t.graze.toFixed(2)} m from the cone (not ${c.toFixed(2)}) so the line connects.`,
      });
  });
}

export function buildPath(track: Track, opts: BuildOptions = {}): Path {
  const issues: Issue[] = [];
  const closed = !!opts.closed;
  const R = track.params.turnRadius;
  const c = track.params.coneClearance;
  const turns = expandTurns(track, issues);
  const start = startTerminal(track).point;
  const finish = finishTerminal(track).point;

  if (R < c) {
    turns.forEach((t, k) => {
      if (t.mode === 'graze') {
        t.mode = 'cone';
        issues.push({ code: 'GRAZE_R_LT_C', severity: 'info', turn: k, message: `Turn ${k + 1}: R is below the cone clearance; using the cone as centre.` });
      }
    });
  }

  const segs: Seg[] = [];
  if (turns.length === 0) {
    if (!closed) {
      const d = sub(finish, start);
      const len = Math.hypot(d.x, d.y);
      segs.push({ kind: 'line', a: start, b: finish, dir: norm(d), len, valid: true });
    }
  } else {
    const want = turns.map((t) => t.mode === 'graze' && t.pinned === undefined);
    const n = turns.length;
    // Graze centres for given graze distances, on a copy of the turns. Score: missing
    // tangents first, then auto graze turns that fell back to the cone. `graft` adds the
    // graft step (slow when many turns fell back), left out while searching.
    const solve = (clear: number[], graft: boolean) => {
      const ts = turns.map((t) => ({ ...t }));
      const iss: Issue[] = [];
      resolveGraze(ts, R, c, start, finish, closed, iss, undefined, clear);
      const grafted = graft ? graftGraze(ts, want, track.cones, R, c, start, finish, closed, iss) : new Map<number, number>();
      const ch = computeChain(ts, ts.map((t) => t.centre), R, start, finish, closed);
      const score = 1000 * ch.tangents.filter((t) => !t.valid).length + ts.filter((t, k) => want[k] && t.mode === 'cone').length;
      return { ts, iss, grafted, score, clear };
    };
    let best = solve(turns.map(() => c), true);
    // Pinned centres next to a missing tangent (e.g. pulled in line with the cones, onto the
    // next turn's circle) move towards their cones along the pinned directions: the smallest
    // graze distance, shared by them, that does as well as cone-centred, by bisection with the
    // other graze turns re-solved each step. Re-run on every drag, so kept to a few solves.
    if (best.score >= 1000 && R - c > 1e-9) {
      const ch = computeChain(best.ts, best.ts.map((t) => t.centre), R, start, finish, closed);
      const near = new Set(
        ch.tangents.flatMap((t, i) => (t.valid ? [] : closed ? [(i - 1 + n) % n, i % n] : [i - 1, i].filter((k) => k >= 0 && k < n))),
      );
      const group = [...near].filter((k) => turns[k]!.mode === 'graze' && turns[k]!.pinned !== undefined);
      if (group.length) {
        const withG = (g: number) => best.clear.map((x, j) => (group.includes(j) ? Math.max(x, g) : x));
        const base = solve(best.clear, false).score;
        const top = solve(withG(R), false).score;
        if (top < base) {
          let lo = c;
          let hi = R;
          for (let i = 0; i < PIN_BISECT; i++) {
            const mid = (lo + hi) / 2;
            if (solve(withG(mid), false).score <= top) hi = mid;
            else lo = mid;
          }
          const widened = solve(withG(hi), true);
          if (widened.score < best.score) best = widened;
        }
      }
    }
    turns.splice(0, turns.length, ...best.ts);
    issues.push(...best.iss);
    widenGraze(turns, want, best.grafted, R, c, start, finish, closed, issues);
    reportWidened(turns, c, issues);
    const centres = turns.map((t) => t.centre);
    const ch = computeChain(turns, centres, R, start, finish, closed);
    const pushLine = (t: Tangent, k: number) => {
      if (!t.valid) {
        if (!closed && k === 0)
          issues.push({ code: 'START_INSIDE_CIRCLE', severity: 'error', turn: 0, seg: segs.length, message: 'The start point is inside the first turn circle.' });
        else if (!closed && k === n)
          issues.push({ code: 'FINISH_INSIDE_CIRCLE', severity: 'error', turn: n - 1, seg: segs.length, message: 'The finish point is inside the last turn circle.' });
        else
          issues.push({
            code: 'NO_TANGENT',
            severity: 'error',
            turn: k,
            seg: segs.length,
            args: { from: ((k - 1 + n) % n) + 1, to: k + 1 },
            message: `No line from turn ${((k - 1 + n) % n) + 1} to turn ${k + 1}: opposite turns on centres closer than 2R. Flip a side or reduce R.`,
          });
      }
      if (t.length > 1e-9 || !t.valid) segs.push({ kind: 'line', a: t.from, b: t.to, dir: t.dir, len: t.length, valid: t.valid });
    };
    for (let k = 0; k < n; k++) {
      pushLine(ch.tangents[k]!, k);
      const t = turns[k]!;
      const sweep = ch.base[k]! + TAU * t.extraLaps;
      const arc: ArcSeg = { kind: 'arc', c: t.centre, r: R, s: t.s, a0: ch.phiIn[k]!, sweep, baseSweep: ch.base[k]!, len: R * sweep, turn: k };
      segs.push(arc);
      if (t.mode === 'graze' && t.pinned !== undefined && t.touch && t.extraLaps === 0) {
        const ta = angleOf(sub(t.touch, t.centre));
        const rel = t.s > 0 ? mod2pi(ta - arc.a0) : mod2pi(arc.a0 - ta);
        if (rel > arc.baseSweep + 1e-9)
          issues.push({ code: 'GRAZE_OFF_ARC', severity: 'warn', turn: k, message: `Turn ${k + 1}: the pinned centre puts the cone contact outside the ridden arc.` });
      }
    }
    if (!closed) pushLine(ch.tangents[n]!, n);
  }

  const path: Path = { segs, length: segs.reduce((a, s) => a + s.len, 0), turns, issues, closed, r: R };
  if (!opts.skipValidation) validatePath(track, path);
  return path;
}
