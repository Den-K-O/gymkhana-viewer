/** Everything the print pages need, derived from the track and the active path. */
import { useMemo } from 'react';
import { S } from '../app/strings';
import type { Path } from '../geometry/types';
import type { Track } from '../model/types';
import { simulate } from '../sim/speed';
import { courseBounds, pageSpec, pages } from './layout';
import { breakCandidates, paginate } from './paginate';
import type { SheetContext } from './PrintSheets';

export function buildSheetContext(track: Track, path: Path, date = new Date()): SheetContext {
  const settings = track.print ?? { showPivots: false };
  const panels = paginate(track, path);
  const hasRoute = path.turns.length > 0;
  const time = hasRoute ? simulate(path, track.params.sim).time : 0;
  const meta = [
    `R ${track.params.turnRadius.toFixed(1)} ${S.u.m}`,
    S.sheet.cones(track.cones.length),
    ...(hasRoute ? [`${path.length.toFixed(0)} ${S.u.m}`, `≈ ${time.toFixed(1)} ${S.u.s}`] : []),
    ...(track.params.fluidity > 0 ? [S.sheet.fluidity(track.params.fluidity.toFixed(2))] : []),
  ];
  return {
    track,
    path,
    panels,
    cands: breakCandidates(path),
    bounds: courseBounds(track, path),
    spec: pageSpec(settings),
    meta,
    date: date.toISOString().slice(0, 10),
  };
}

export function usePrintModel(track: Track, path: Path, active: boolean) {
  return useMemo(() => {
    if (!active) return null;
    const ctx = buildSheetContext(track, path);
    return { ctx, pages: pages(ctx.panels, track.print ?? { showPivots: false }) };
  }, [active, track, path]);
}
