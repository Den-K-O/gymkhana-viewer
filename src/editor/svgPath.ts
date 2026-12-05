import type { Seg } from '../geometry/types';
import { fromAngle } from '../geometry/vec';

const f = (n: number) => +n.toFixed(4);

/**
 * SVG path data for segments, in world coordinates. Render inside a group with
 * `scale(1,-1)` so that world CCW matches SVG's positive sweep direction.
 */
export function segsToD(segs: Seg[]): string {
  let d = '';
  let started = false;
  for (const seg of segs) {
    if (seg.kind === 'line') {
      if (!started) d += `M${f(seg.a.x)} ${f(seg.a.y)}`;
      d += `L${f(seg.b.x)} ${f(seg.b.y)}`;
      started = true;
      continue;
    }
    const p0 = fromAngle(seg.a0);
    if (!started) d += `M${f(seg.c.x + seg.r * p0.x)} ${f(seg.c.y + seg.r * p0.y)}`;
    started = true;
    if (seg.sweep < 1e-9) continue;
    // Split into pieces under π so full laps render (SVG cannot draw a full circle in one arc).
    const pieces = Math.max(1, Math.ceil(seg.sweep / (Math.PI * 0.95)));
    for (let i = 1; i <= pieces; i++) {
      const a = seg.a0 + (seg.s * seg.sweep * i) / pieces;
      const p = fromAngle(a);
      d += `A${f(seg.r)} ${f(seg.r)} 0 0 ${seg.s > 0 ? 1 : 0} ${f(seg.c.x + seg.r * p.x)} ${f(seg.c.y + seg.r * p.y)}`;
    }
  }
  return d;
}
