import type { FluidStatus } from '../../fluid/useFluidPath';
import { useEditor } from '../../app/store';
import { S } from '../../app/strings';
import { SKILL_PRESETS } from '../../model/defaults';
import { setParams } from '../../model/ops';
import type { CentreMode, TrackParams } from '../../model/types';

/** Range slider whose drag is a single undo step. */
function Slider(props: { value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const st = useEditor.getState;
  return (
    <input
      type="range"
      {...props}
      onChange={(e) => props.onChange(+e.target.value)}
      onPointerDown={() => st().beginGesture()}
      onPointerUp={() => st().endGesture()}
      onBlur={() => st().endGesture()}
    />
  );
}

export function ParamsPanel({ fluid }: { fluid?: { status: FluidStatus; ms?: number } }) {
  const p = useEditor((s) => s.track.params);
  const mode = useEditor((s) => s.mode);
  const set = (patch: Partial<TrackParams>) => useEditor.getState().apply((t) => setParams(t, patch));

  return (
    <section className="section">
      <h2>{S.params}</h2>
      <label className="field">
        <span>
          {S.radius}: <b>{p.turnRadius.toFixed(1)} {S.u.m}</b>
        </span>
        <Slider min={1} max={6} step={0.1} value={p.turnRadius} onChange={(v) => set({ turnRadius: v })} />
      </label>
      <div className="presets">
        {(Object.keys(SKILL_PRESETS) as (keyof typeof SKILL_PRESETS)[]).map((k) => (
          <button key={k} className={p.turnRadius === SKILL_PRESETS[k] ? 'on' : ''} onClick={() => set({ turnRadius: SKILL_PRESETS[k] })}>
            {S.preset[k]} {SKILL_PRESETS[k]}
          </button>
        ))}
      </div>
      <label className="field">
        <span>
          {S.clearance}: <b>{p.coneClearance.toFixed(2)} {S.u.m}</b>
        </span>
        <Slider min={0.3} max={1} step={0.05} value={p.coneClearance} onChange={(v) => set({ coneClearance: v })} />
      </label>
      <label className="field">
        <span>{S.centreMode}</span>
        <select value={p.defaultCentre} onChange={(e) => set({ defaultCentre: e.target.value as CentreMode })}>
          <option value="graze">{S.centreGraze}</option>
          <option value="cone">{S.centreCone}</option>
        </select>
      </label>
      <label className="field">
        <span>
          {S.fluidity}: <b>{p.fluidity.toFixed(2)}</b>
        </span>
        <Slider min={0} max={1} step={0.05} value={p.fluidity} onChange={(v) => set({ fluidity: v })} />
        <span className="ends">
          <span>{S.fluidityEnds[0]}</span>
          <span>{S.fluidityEnds[1]}</span>
        </span>
      </label>
      {fluid?.status === 'solving' && <p className="muted small">{S.fluidSolving}</p>}
      {fluid?.status === 'ready' && fluid.ms !== undefined && <p className="muted small">{S.fluidReady(fluid.ms)}</p>}
      {fluid?.status === 'failed' && <p className="chip">{S.fluidFailed}</p>}
      {fluid && fluid.status !== 'off' && mode === 'route' && <p className="muted small">{S.fluidRouteHint}</p>}

      <h2>{S.grid}</h2>
      <div className="row">
        <label className="check">
          <input type="checkbox" checked={p.grid.snap} onChange={(e) => set({ grid: { ...p.grid, snap: e.target.checked } })} />
          {S.snapToGrid}
        </label>
        <select value={p.grid.step} onChange={(e) => set({ grid: { ...p.grid, step: +e.target.value } })} title={S.gridStep}>
          {[0.1, 0.25, 0.5, 1].map((v) => (
            <option key={v} value={v}>
              {v} {S.u.m}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
