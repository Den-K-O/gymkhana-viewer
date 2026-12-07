import { useState } from 'react';
import { useEditor } from '../../app/store';
import { S } from '../../app/strings';
import type { Path } from '../../geometry/types';
import { deleteTurns, flipTurn, repeatAt, setRepeat, turnLabel, updateTurn } from '../../model/routeOps';
import type { CentreMode, Dir } from '../../model/types';
import { NumberField } from './NumberField';

/** Route mode sidebar: the turn list with issue marks, then the editor for the selection. */
export function TurnPanel({ path }: { path: Path }) {
  const track = useEditor((s) => s.track);
  const selection = useEditor((s) => s.selection);
  const insertAt = useEditor((s) => s.insertAt);
  const tool = useEditor((s) => s.tool);
  const st = useEditor.getState;
  const turns = track.route.turns;

  // Worst issue per stored turn (issues are indexed by expanded turn).
  const worst = new Map<number, string>();
  for (const iss of path.issues) {
    const src = iss.turn !== undefined ? path.turns[iss.turn]?.src : undefined;
    if (src === undefined) continue;
    const cur = worst.get(src);
    if (cur === 'error' || (cur === 'warn' && iss.severity === 'info')) continue;
    worst.set(src, iss.severity);
  }

  const sel = selection?.kind === 'turn' ? selection : null;
  const lo = sel ? Math.min(sel.index, sel.end ?? sel.index) : -1;
  const hi = sel ? Math.max(sel.index, sel.end ?? sel.index) : -1;
  const endRow = (
    <li key="end" className="route-end">
      ▸ {S.routeEnd}
    </li>
  );

  return (
    <section className="section">
      <h2>{S.turns}</h2>
      <div className="row">
        <button className={tool === 'pivot' ? 'on' : ''} title={S.pivotToolTitle} onClick={() => st().setTool(tool === 'pivot' ? 'select' : 'pivot')}>
          ◆ {S.pivotTool}
        </button>
        {insertAt !== null && <button onClick={() => st().setInsertAt(null)}>{S.appendAtEnd}</button>}
        <span className="spacer" />
        {turns.length > 0 && (
          <button
            className="danger"
            onClick={() => {
              if (!window.confirm(S.confirmClearRoute)) return;
              st().apply((t) => deleteTurns(t, 0, t.route.turns.length - 1));
              st().select(null);
              st().setInsertAt(null);
            }}
          >
            {S.clearRoute}
          </button>
        )}
      </div>
      {turns.length === 0 ? (
        <p className="muted">{S.routeEmpty}</p>
      ) : (
        <ol className="turn-list">
          {turns.map((t, i) => {
            const rep = repeatAt(track, i);
            const cls = [
              i >= lo && i <= hi ? 'on' : '',
              rep ? 'in-repeat' : '',
              rep?.from === i ? 'repeat-first' : '',
              rep?.to === i ? 'repeat-last' : '',
            ].join(' ');
            return [
              insertAt === i ? endRow : null,
              <li
                key={i}
                className={cls}
                onClick={(e) => {
                  if (e.shiftKey && sel) st().select({ kind: 'turn', index: sel.index, end: i });
                  else st().select({ kind: 'turn', index: i });
                }}
              >
                <span className="num">{i + 1}.</span>
                <span className="label">{turnLabel(track, t, S.dirShort)}</span>
                {worst.get(i) && <span className={`mark ${worst.get(i)}`}>●</span>}
                {rep?.from === i && <span className="badge">{S.repeatOf(rep.times)}</span>}
              </li>,
            ];
          })}
          {insertAt === null && endRow}
        </ol>
      )}
      {sel && (lo === hi ? <TurnEditor index={lo} /> : <RangeEditor from={lo} to={hi} />)}
      {sel && lo === hi && <p className="muted small">{S.rangeHint}</p>}
    </section>
  );
}

function TurnEditor({ index }: { index: number }) {
  const track = useEditor((s) => s.track);
  const st = useEditor.getState;
  const t = track.route.turns[index];
  if (!t) return null;
  const isCone = 'cone' in t.at;
  const rep = repeatAt(track, index);

  return (
    <div className="editor">
      <h3>
        {S.turn(index + 1)}: {turnLabel(track, t, S.dirShort)}
        {!isCone && <span className="muted"> · {S.pivotTurn}</span>}
      </h3>
      <div className="row">
        <span className="small">{S.direction}:</span>
        <b className="small">{S.dirs[t.dir as Dir]}</b>
        <span className="spacer" />
        <button title="X" onClick={() => st().apply((tr) => flipTurn(tr, index))}>
          ⇄ {S.flip}
        </button>
      </div>
      <NumberField
        label={S.laps}
        value={t.extraLaps + 1}
        step={1}
        digits={0}
        min={1}
        max={20}
        onCommit={(v) => st().apply((tr) => updateTurn(tr, index, { extraLaps: Math.round(v) - 1 }))}
      />
      {isCone && (
        <label className="field">
          <span>{S.centreMode} (C)</span>
          <select
            value={t.centre ?? ''}
            onChange={(e) => st().apply((tr) => updateTurn(tr, index, { centre: (e.target.value || undefined) as CentreMode | undefined, offsetAngle: undefined }))}
          >
            <option value="">{S.centreDefault(track.params.defaultCentre === 'graze' ? S.centreGraze : S.centreCone)}</option>
            <option value="graze">{S.centreGraze}</option>
            <option value="cone">{S.centreCone}</option>
          </select>
        </label>
      )}
      {t.offsetAngle !== undefined && (
        <div className="row">
          <span className="muted small">{S.centrePinned}</span>
          <span className="spacer" />
          <button onClick={() => st().apply((tr) => updateTurn(tr, index, { offsetAngle: undefined }))}>{S.centreAuto}</button>
        </div>
      )}
      <div className="row">
        <button
          onClick={() => {
            st().setInsertAt(index);
            st().select(null);
          }}
        >
          {S.insertBefore}
        </button>
        {rep && <button onClick={() => st().apply((tr) => setRepeat(tr, rep.from, rep.to, 1))}>{S.repeatRemove}</button>}
        <span className="spacer" />
        <button
          className="danger"
          onClick={() => {
            st().apply((tr) => deleteTurns(tr, index));
            st().select(null);
          }}
        >
          {S.deleteTurn}
        </button>
      </div>
    </div>
  );
}

function RangeEditor({ from, to }: { from: number; to: number }) {
  const track = useEditor((s) => s.track);
  const st = useEditor.getState;
  const existing = track.route.repeats?.find((r) => r.from === from && r.to === to);
  const [times, setTimes] = useState(existing?.times ?? 2);

  return (
    <div className="editor">
      <h3>{S.turnsRange(from + 1, to + 1)}</h3>
      <div className="row">
        <NumberField label={`${S.repeat} — ${S.repeatTimes}`} value={times} step={1} digits={0} min={1} max={50} onCommit={setTimes} />
        <button onClick={() => st().apply((tr) => setRepeat(tr, from, to, times))}>{S.repeatApply}</button>
      </div>
      <div className="row">
        {existing && <button onClick={() => st().apply((tr) => setRepeat(tr, from, to, 1))}>{S.repeatRemove}</button>}
        <span className="spacer" />
        <button
          className="danger"
          onClick={() => {
            st().apply((tr) => deleteTurns(tr, from, to));
            st().select(null);
          }}
        >
          {S.deleteTurns}
        </button>
      </div>
    </div>
  );
}
