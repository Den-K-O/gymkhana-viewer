import { useMemo, useState } from 'react';
import { buildPath } from '../geometry/route';
import { FIGURES } from '../model/fixtures/figures';
import { SKILL_PRESETS } from '../model/defaults';
import type { CentreMode, Track } from '../model/types';
import { ConeLabels, Cones, GateShape, Grid, PathShape, trackBounds } from '../editor/layers';
import { Viewport } from '../editor/Viewport';
import { S } from './strings';

export function App() {
  const [figure, setFigure] = useState('gp8');
  const [R, setR] = useState<number>(SKILL_PRESETS.intermediate);
  const [c, setC] = useState(0.6);
  const [centre, setCentre] = useState<CentreMode>('graze');

  const track: Track = useMemo(() => {
    const base = FIGURES[figure]!;
    return { ...base, params: { ...base.params, turnRadius: R, coneClearance: c, defaultCentre: centre } };
  }, [figure, R, c, centre]);
  const path = useMemo(() => buildPath(track), [track]);
  const bounds = useMemo(() => trackBounds(track), [track]);
  const hasRoute = track.route.turns.length > 0;

  return (
    <div className="app">
      <aside className="panel">
        <h1>{S.appTitle}</h1>
        <label>
          {S.figure}
          <select value={figure} onChange={(e) => setFigure(e.target.value)}>
            {Object.entries(FIGURES).map(([k, t]) => (
              <option key={k} value={k}>
                {t.name}
                {t.route.turns.length ? ' ✓' : ''}
              </option>
            ))}
          </select>
        </label>

        <label>
          {S.radius}: <b>{R.toFixed(1)} m</b>
          <input type="range" min={1} max={6} step={0.1} value={R} onChange={(e) => setR(+e.target.value)} />
        </label>
        <div className="presets">
          {(Object.keys(SKILL_PRESETS) as (keyof typeof SKILL_PRESETS)[]).map((k) => (
            <button key={k} className={R === SKILL_PRESETS[k] ? 'on' : ''} onClick={() => setR(SKILL_PRESETS[k])}>
              {S.preset[k]} {SKILL_PRESETS[k]}
            </button>
          ))}
        </div>

        <label>
          {S.clearance}: <b>{c.toFixed(2)} m</b>
          <input type="range" min={0.3} max={1} step={0.05} value={c} onChange={(e) => setC(+e.target.value)} />
        </label>

        <label>
          {S.centreMode}
          <select value={centre} onChange={(e) => setCentre(e.target.value as CentreMode)}>
            <option value="graze">{S.centreGraze}</option>
            <option value="cone">{S.centreCone}</option>
          </select>
        </label>

        <p className="chip">
          {S.fluidity} {track.params.fluidity}: {S.fluidityPending}
        </p>

        {hasRoute ? (
          <>
            <p>
              {S.length}: <b>{S.metres(path.length)}</b>
            </p>
            <h2>{S.issues}</h2>
            {path.issues.length === 0 ? (
              <p className="ok">{S.noIssues}</p>
            ) : (
              <ul className="issues">
                {path.issues.map((i, k) => (
                  <li key={k} className={i.severity}>
                    <code>{i.code}</code> {i.message}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="muted">{S.noRoute}</p>
        )}
      </aside>

      <main className="stage">
        <Viewport bounds={bounds} fitKey={figure} overlay={(px) => <ConeLabels track={track} px={px} />}>
          <Grid b={bounds} />
          <GateShape gate={track.start} kind="start" />
          {track.finish && <GateShape gate={track.finish} kind="finish" />}
          {hasRoute && <PathShape path={path} />}
          <Cones track={track} />
        </Viewport>
      </main>
    </div>
  );
}
