import { useEditor } from '../app/store';
import { S } from '../app/strings';
import { NumberField } from '../editor/panels/NumberField';
import { CLUB_SIM, ELITE_SIM } from '../model/defaults';
import { setParams } from '../model/ops';
import type { SimParams } from '../model/types';
import type { SimResult } from '../sim/speed';
import { saveBike, SKINS } from './bikes';
import { RATES, usePlayback } from './playback';

const same = (a: SimParams, b: SimParams) => (Object.keys(a) as (keyof SimParams)[]).every((k) => a[k] === b[k]);

export function PreviewPanel({ sim }: { sim: SimResult | null }) {
  const pb = usePlayback();
  const p = useEditor((s) => s.track.params.sim);
  const setSim = (patch: Partial<SimParams>) => useEditor.getState().apply((t) => setParams(t, { sim: { ...t.params.sim, ...patch } }));
  const preset = same(p, CLUB_SIM) ? 'club' : same(p, ELITE_SIM) ? 'elite' : 'custom';
  const dur = sim?.time ?? 0;

  return (
    <section className="section">
      <h2>{S.preview}</h2>
      <div className="row">
        <button className="play" onClick={() => togglePlay(dur)} title={S.playKey}>
          {pb.playing ? `❚❚ ${S.pause}` : `▶ ${S.play}`}
        </button>
        <select value={pb.rate} onChange={(e) => pb.set({ rate: +e.target.value })} title={S.rate}>
          {RATES.map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
        <span className="spacer" />
        <b className="small">{S.seconds(dur)}</b>
      </div>
      <input
        className="scrubber"
        type="range"
        min={0}
        max={dur}
        step={0.01}
        value={Math.min(pb.time, dur)}
        onChange={(e) => {
          pb.setPlaying(false);
          pb.setTime(+e.target.value);
        }}
      />
      <div className="row wrap">
        <label className="check">
          <input type="checkbox" checked={pb.follow} onChange={(e) => pb.set({ follow: e.target.checked })} />
          {S.follow}
        </label>
        <label className="check">
          <input type="checkbox" checked={pb.trail} onChange={(e) => pb.set({ trail: e.target.checked })} />
          {S.trail}
        </label>
        <label className="check">
          <input type="checkbox" checked={pb.heatmap} onChange={(e) => pb.set({ heatmap: e.target.checked })} />
          {S.heatmap}
        </label>
      </div>
      <label className="field">
        <span>{S.bike}</span>
        <select
          className="bike-select"
          value={SKINS.some((s) => s.id === pb.bike) ? pb.bike : SKINS[0]!.id}
          onChange={(e) => {
            pb.set({ bike: e.target.value });
            saveBike(e.target.value);
          }}
        >
          {SKINS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>

      <h2>{S.rider}</h2>
      <label className="field">
        <span>{S.simPreset}</span>
        <select
          value={preset}
          onChange={(e) => {
            if (e.target.value === 'club') setSim(CLUB_SIM);
            if (e.target.value === 'elite') setSim(ELITE_SIM);
          }}
        >
          <option value="club">{S.presetClub}</option>
          <option value="elite">{S.presetElite}</option>
          {preset === 'custom' && <option value="custom">{S.presetCustom}</option>}
        </select>
      </label>
      <div className="row2">
        <NumberField label={S.maxLean} unit="°" step={1} digits={0} min={15} max={65} value={p.maxLeanDeg} onCommit={(v) => setSim({ maxLeanDeg: v })} />
        <NumberField label={S.leanRate} unit={S.u.degS} step={10} digits={0} min={30} max={720} value={p.leanRateDeg} onCommit={(v) => setSim({ leanRateDeg: v })} />
        <NumberField label={S.accel} unit={S.u.ms2} step={0.5} digits={1} min={0.5} max={15} value={p.accel} onCommit={(v) => setSim({ accel: v })} />
        <NumberField label={S.brake} unit={S.u.ms2} step={0.5} digits={1} min={0.5} max={15} value={p.brake} onCommit={(v) => setSim({ brake: v })} />
        <NumberField label={S.vMax} unit={S.u.ms} step={0.5} digits={1} min={2} max={40} value={p.vMax} onCommit={(v) => setSim({ vMax: v })} />
        <NumberField label={S.minTransition} unit={S.u.m} step={0.05} digits={2} min={0.05} max={3} value={p.minTransition} onCommit={(v) => setSim({ minTransition: v })} />
      </div>
    </section>
  );
}

/** Play / pause; playing from the end restarts. */
export function togglePlay(duration: number) {
  const pb = usePlayback.getState();
  if (pb.playing) pb.setPlaying(false);
  else {
    if (pb.time >= duration - 1e-6) pb.setTime(0);
    pb.setPlaying(true);
  }
}
