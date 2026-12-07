import { useMemo } from 'react';
import { S } from '../app/strings';
import { segOffsets } from '../geometry/sample';
import type { Path } from '../geometry/types';
import { stateAt, type SimResult } from '../sim/speed';
import { usePlayback } from './playback';
import { turnAt } from './PreviewLayer';

export function Hud({ path, sim }: { path: Path; sim: SimResult }) {
  const time = usePlayback((s) => s.time);
  const offsets = useMemo(() => segOffsets(path), [path]);
  const st = stateAt(sim, time);
  const turn = turnAt(path, st.s, offsets);
  const lean = (st.lean * 180) / Math.PI;
  return (
    <div className="hud">
      <div>
        <span>{S.hudTime}</span>
        <b>
          {Math.min(time, sim.time).toFixed(2)} / {sim.time.toFixed(2)} {S.u.s}
        </b>
      </div>
      <div>
        <span>{S.hudSpeed}</span>
        <b>{(st.v * 3.6).toFixed(1)} {S.u.kmh}</b>
      </div>
      <div>
        <span>{S.hudLean}</span>
        <b>
          {Math.abs(lean).toFixed(0)}° {lean > 0.5 ? S.dirShort.L : lean < -0.5 ? S.dirShort.R : ''}
        </b>
      </div>
      <div>
        <span>{S.hudTurn}</span>
        <b>
          {turn || '–'} / {path.turns.length}
        </b>
      </div>
    </div>
  );
}
