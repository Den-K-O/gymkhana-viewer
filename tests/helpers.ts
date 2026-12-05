import { defaultGate, defaultParams } from '../src/model/defaults';
import { parseRoute } from '../src/model/fixtures/figures';
import type { CentreMode, Gate, Track } from '../src/model/types';
import type { ArcSeg, IssueCode, Path } from '../src/geometry/types';

export interface TrackOpts {
  cones: Record<string, [number, number]>;
  pivots?: Record<string, [number, number]>;
  route?: string;
  R?: number;
  c?: number;
  centre?: CentreMode;
  start?: Partial<Gate>;
  finish?: Partial<Gate>;
}

export function track(o: TrackOpts): Track {
  return {
    schema: 1,
    name: 'test',
    start: defaultGate(o.start),
    finish: o.finish ? defaultGate(o.finish) : undefined,
    cones: Object.entries(o.cones).map(([id, [x, y]]) => ({ id, x, y, label: id })),
    pivots: Object.entries(o.pivots ?? {}).map(([id, [x, y]]) => ({ id, x, y })),
    route: { turns: parseRoute(o.route ?? '') },
    params: defaultParams({
      turnRadius: o.R ?? 2,
      coneClearance: o.c ?? 0.6,
      defaultCentre: o.centre ?? 'cone',
      bikeMinRadius: 0,
    }),
  };
}

export const arcs = (p: Path): ArcSeg[] => p.segs.filter((s): s is ArcSeg => s.kind === 'arc');
export const codes = (p: Path): IssueCode[] => p.issues.map((i) => i.code);
export const count = (p: Path, code: IssueCode): number => p.issues.filter((i) => i.code === code).length;

/** Tangent line lengths between turns (excludes the start and finish lines on open paths). */
export function innerLineLengths(p: Path): number[] {
  const out: number[] = [];
  let seenArc = false;
  let pending: number | null = null;
  for (const s of p.segs) {
    if (s.kind === 'arc') {
      if (seenArc) out.push(pending ?? 0);
      seenArc = true;
      pending = null;
    } else if (seenArc) pending = s.len;
  }
  return out;
}
