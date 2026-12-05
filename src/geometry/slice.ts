/** Cut a path into pieces by arc length (for print panels and colour runs). */
import { segOffsets, segPointAt } from './sample';
import type { Path, Seg } from './types';

/** One segment trimmed to [d0, d1] (distances along it). */
export function trimSeg(seg: Seg, d0: number, d1: number): Seg {
  const len = Math.max(0, d1 - d0);
  if (seg.kind === 'line') {
    const a = segPointAt(seg, d0).p;
    const b = segPointAt(seg, d1).p;
    return { ...seg, a, b, len };
  }
  const sweep = len / seg.r;
  return { ...seg, a0: seg.a0 + (seg.s * d0) / seg.r, sweep, baseSweep: Math.min(seg.baseSweep, sweep), len };
}

/** The part of the path between arc lengths s0 and s1 (clamped), as segments. */
export function slicePath(path: Path, s0: number, s1: number, offsets = segOffsets(path)): Seg[] {
  const a = Math.max(0, Math.min(path.length, s0));
  const b = Math.max(a, Math.min(path.length, s1));
  const out: Seg[] = [];
  path.segs.forEach((seg, i) => {
    const o = offsets[i]!;
    const d0 = Math.max(0, a - o);
    const d1 = Math.min(seg.len, b - o);
    if (d1 - d0 > 1e-9) out.push(d0 === 0 && d1 === seg.len ? seg : trimSeg(seg, d0, d1));
  });
  return out;
}
