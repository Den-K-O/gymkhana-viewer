/** Preview-mode canvas overlay: trail, speed heatmap and the bike sprite (SPEC §6.2). */
import { useEffect, useMemo } from 'react';
import { sampleAt, segOffsets } from '../geometry/sample';
import type { Path } from '../geometry/types';
import type { Vec } from '../geometry/vec';
import type { SimResult } from '../sim/speed';
import { stateAt } from '../sim/speed';
import { fadeBySeg } from '../editor/layers';
import { segsToD } from '../editor/svgPath';
import { slicePath } from '../geometry/slice';
import { Bike } from './Bike';
import { usePlayback } from './playback';

/** Blue → green → yellow → red for u in [0, 1]. */
export function heatColor(u: number): string {
  const x = Math.max(0, Math.min(1, u));
  const hue = 240 - 240 * x;
  return `hsl(${hue.toFixed(0)} 85% 45%)`;
}

export function PreviewLayer({ path, sim, onFollow }: { path: Path; sim: SimResult; onFollow: (p: Vec) => void }) {
  const time = usePlayback((s) => s.time);
  const follow = usePlayback((s) => s.follow);
  const trail = usePlayback((s) => s.trail);
  const heatmap = usePlayback((s) => s.heatmap);
  const offsets = useMemo(() => segOffsets(path), [path]);

  const st = stateAt(sim, time);
  const smp = sampleAt(path, st.s, offsets);

  useEffect(() => {
    if (follow) onFollow(smp.p);
  }, [follow, smp.p.x, smp.p.y]); // eslint-disable-line react-hooks/exhaustive-deps

  const heat = useMemo(() => {
    if (!heatmap) return null;
    let vmax = 0;
    for (const v of sim.v) vmax = Math.max(vmax, v);
    const step = 0.25;
    const out: React.ReactNode[] = [];
    let prev = sampleAt(path, 0, offsets).p;
    const stride = Math.max(1, Math.round(step / (sim.s[1]! - sim.s[0]! || step)));
    for (let i = stride; i < sim.s.length; i += stride) {
      const p = sampleAt(path, sim.s[i]!, offsets).p;
      out.push(<line key={i} x1={prev.x} y1={prev.y} x2={p.x} y2={p.y} stroke={heatColor(vmax > 0 ? sim.v[i]! / vmax : 0)} />);
      prev = p;
    }
    return <g className="heatmap">{out}</g>;
  }, [heatmap, sim, path, offsets]);

  return (
    <g className="preview-layer">
      {heat}
      {trail && !heatmap && <Trail path={path} s={st.s} offsets={offsets} />}
      <Bike x={smp.p.x} y={smp.p.y} heading={smp.heading} lean={st.lean} />
    </g>
  );
}

/**
 * The ridden part of the path, cut exactly at the bike. Earlier turns fade (as in route
 * mode), so laps ridden over and over do not turn into one solid figure.
 */
function Trail({ path, s, offsets }: { path: Path; s: number; offsets: number[] }) {
  const segs = slicePath(path, 0, s, offsets);
  if (!segs.length) return null;
  let current = 0;
  for (const sg of segs) if (sg.kind === 'arc') current = sg.turn;
  const ridden: Path = { ...path, segs, turns: path.turns.slice(0, current + 1) };
  const op = fadeBySeg(ridden, current);
  const runs: { from: number; to: number; o: number }[] = [];
  op.forEach((o, i) => {
    const last = runs[runs.length - 1];
    if (last && last.o === o) last.to = i + 1;
    else runs.push({ from: i, to: i + 1, o });
  });
  return (
    <g className="trail">
      {runs.map((r) => (
        <path key={r.from} d={segsToD(segs.slice(r.from, r.to))} style={r.o < 1 ? { opacity: r.o } : undefined} />
      ))}
    </g>
  );
}

/** Number of the (expanded) turn the rider is in or has just left at arc length s; 0 before the first. */
export function turnAt(path: Path, s: number, offsets = segOffsets(path)): number {
  const seg = sampleAt(path, s, offsets).seg;
  for (let i = seg; i >= 0; i--) {
    const sg = path.segs[i];
    if (sg?.kind === 'arc') return sg.turn + 1;
  }
  return 0;
}
