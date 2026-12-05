import type { Track } from './types';

let counter = 0;

/** Short unique id, stable across label changes. */
export function newId(prefix: string): string {
  counter = (counter + 1) % 1296;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36).padStart(2, '0')}${Math.random().toString(36).slice(2, 5)}`;
}

/** A, B, …, Z, AA, AB, … */
export function labelAt(i: number): string {
  let s = '';
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/** First label in the A, B, … sequence that no cone uses yet. */
export function nextConeLabel(track: Track): string {
  const used = new Set(track.cones.map((c) => c.label ?? c.id));
  for (let i = 0; ; i++) {
    const l = labelAt(i);
    if (!used.has(l)) return l;
  }
}
