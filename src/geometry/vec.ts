/** 2D vector helpers. Units are metres; angles are radians, CCW-positive. */

export interface Vec {
  x: number;
  y: number;
}

export const TAU = Math.PI * 2;

export const v = (x: number, y: number): Vec => ({ x, y });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y;
/** z-component of the 3D cross product: > 0 when b is to the left of a. */
export const cross = (a: Vec, b: Vec): number => a.x * b.y - a.y * b.x;
export const len = (a: Vec): number => Math.hypot(a.x, a.y);
export const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);
/** Rotate +90° (left normal). */
export const rot90 = (a: Vec): Vec => ({ x: -a.y, y: a.x });
export const fromAngle = (t: number): Vec => ({ x: Math.cos(t), y: Math.sin(t) });
export const angleOf = (a: Vec): number => Math.atan2(a.y, a.x);
export const lerp = (a: Vec, b: Vec, t: number): Vec => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

export function norm(a: Vec): Vec {
  const l = len(a);
  return l > 0 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
}

export function rotate(a: Vec, t: number): Vec {
  const c = Math.cos(t);
  const s = Math.sin(t);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}

/** Normalise an angle to [0, 2π). */
export function mod2pi(t: number): number {
  const r = t % TAU;
  return r < 0 ? r + TAU : r;
}

/** Normalise an angle to (−π, π]. */
export function wrapPi(t: number): number {
  const r = mod2pi(t);
  return r > Math.PI ? r - TAU : r;
}

/** Distance from point p to segment ab. */
export function distPointSeg(p: Vec, a: Vec, b: Vec): number {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  if (l2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  return dist(p, add(a, scale(ab, t)));
}

/** Intersection parameter of segments p→p2 and q→q2, or null. Returns t on the first segment. */
export function segIntersect(p: Vec, p2: Vec, q: Vec, q2: Vec): { t: number; u: number } | null {
  const r = sub(p2, p);
  const s = sub(q2, q);
  const den = cross(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const qp = sub(q, p);
  const t = cross(qp, s) / den;
  const u = cross(qp, r) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u };
}
