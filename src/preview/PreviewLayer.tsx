/** Preview-mode canvas overlay: trail, speed heatmap and the bike sprite (SPEC §6.2). */
import { useEffect, useMemo } from 'react';
import { sampleAt, segOffsets } from '../geometry/sample';
import type { Path } from '../geometry/types';
import type { Vec } from '../geometry/vec';
import type { SimResult } from '../sim/speed';
import { stateAt } from '../sim/speed';
import { segsToD } from '../editor/svgPath';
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
  const d = useMemo(() => segsToD(path.segs), [path]);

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
      {trail && !heatmap && <path className="trail" d={d} pathLength={Math.max(path.length, 1e-6)} strokeDasharray={`${st.s} ${path.length + 1}`} />}
      <Bike x={smp.p.x} y={smp.p.y} heading={smp.heading} lean={st.lean} />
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
