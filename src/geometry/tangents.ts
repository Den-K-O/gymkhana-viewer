/**
 * Tangent lines between equal-radius turn circles (SPEC §4.1).
 *
 * A turn circle has centre C, radius R and travel sign s (+1 = L/CCW, −1 = R/CW).
 * The point where the travel direction is unit t lies at C − s·R·rot90(t);
 * equivalently the centre is s·R to the left of the travel direction.
 */
import { add, angleOf, dist, fromAngle, rot90, scale, sub, type Vec } from './vec';

export interface Tangent {
  /** Unit direction of travel along the line. */
  dir: Vec;
  from: Vec;
  to: Vec;
  length: number;
  /** False when no real tangent exists (fallback geometry, flagged as an issue). */
  valid: boolean;
}

/** Point on a turn circle where the travel direction is `t`. */
export function pointForDir(c: Vec, r: number, s: number, t: Vec): Vec {
  return sub(c, scale(rot90(t), s * r));
}

/** Tangent from circle A (cA, sA) to circle B (cB, sB), both radius r. */
export function circleToCircle(cA: Vec, sA: number, cB: Vec, sB: number, r: number): Tangent {
  const d = sub(cB, cA);
  const D = Math.hypot(d.x, d.y);
  const alpha = angleOf(d);
  let beta: number;
  let valid = true;
  if (sA === sB) {
    if (D < 1e-12) valid = false;
    beta = alpha;
  } else {
    const k = (2 * sA * r) / D;
    if (!(Math.abs(k) <= 1 + 1e-12)) {
      valid = false;
      beta = alpha;
    } else {
      beta = alpha + Math.asin(Math.max(-1, Math.min(1, k)));
    }
  }
  const t = fromAngle(beta);
  const from = pointForDir(cA, r, sA, t);
  const to = pointForDir(cB, r, sB, t);
  return { dir: t, from, to, length: dist(from, to), valid };
}

/** Tangent from a free point P onto circle B (cB, sB). */
export function pointToCircle(p: Vec, cB: Vec, sB: number, r: number): Tangent {
  const d = sub(cB, p);
  const D = Math.hypot(d.x, d.y);
  const alpha = angleOf(d);
  let valid = true;
  let beta = alpha;
  if (D < r - 1e-12 || D < 1e-12) valid = false;
  else beta = alpha - Math.asin(Math.min(1, (sB * r) / D));
  const t = fromAngle(beta);
  const to = pointForDir(cB, r, sB, t);
  return { dir: t, from: p, to, length: dist(p, to), valid };
}

/** Tangent from circle A (cA, sA) to a free point F. */
export function circleToPoint(cA: Vec, sA: number, f: Vec, r: number): Tangent {
  const d = sub(f, cA);
  const D = Math.hypot(d.x, d.y);
  const alpha = angleOf(d);
  let valid = true;
  let beta = alpha;
  if (D < r - 1e-12 || D < 1e-12) valid = false;
  else beta = alpha + Math.asin(Math.min(1, (sA * r) / D));
  const t = fromAngle(beta);
  const from = pointForDir(cA, r, sA, t);
  return { dir: t, from, to: f, length: dist(from, f), valid };
}

/** Helper for tests and callers: point at angle `phi` on a circle. */
export function onCircle(c: Vec, r: number, phi: number): Vec {
  return add(c, scale(fromAngle(phi), r));
}
