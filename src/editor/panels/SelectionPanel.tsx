import { useState } from 'react';
import { useEditor } from '../../app/store';
import { S } from '../../app/strings';
import type { Cone, Gate, GateType } from '../../model/types';
import { deleteCone, findCone, getGate, placeRelative, removeFinish, updateCone, updateGate, type GateKey } from '../../model/ops';
import { NumberField } from './NumberField';

const DEG = 180 / Math.PI;
/** Gate rotation is shown in degrees relative to the default heading (+y, π/2). */
const toUiDeg = (rad: number) => {
  const d = (rad - Math.PI / 2) * DEG;
  return ((((d + 180) % 360) + 360) % 360) - 180;
};
const fromUiDeg = (deg: number) => Math.PI / 2 + deg / DEG;

export function SelectionPanel() {
  const track = useEditor((s) => s.track);
  const selection = useEditor((s) => s.selection);
  const st = useEditor.getState;

  let body: React.ReactNode;
  if (selection?.kind === 'cone') {
    const cone = findCone(track, selection.id);
    body = cone ? <ConeEditor key={cone.id} cone={cone} /> : null;
  } else if (selection?.kind === 'gate') {
    const gate = getGate(track, selection.key);
    body = gate ? <GateEditor gate={gate} gateKey={selection.key} hasFinish={!!track.finish} /> : null;
  }

  return (
    <section className="section">
      <h2>{S.selection}</h2>
      {body ?? (
        <>
          <p className="muted">{S.nothingSelected}</p>
          {!track.finish && (
            <>
              <p className="muted small">{S.finishDefault}</p>
              <button onClick={() => st().setTool('placeFinish')}>{S.placeFinish}</button>
            </>
          )}
        </>
      )}
    </section>
  );
}

function ConeEditor({ cone }: { cone: Cone }) {
  const track = useEditor((s) => s.track);
  const st = useEditor.getState;
  const [refId, setRefId] = useState('');
  const ref = refId ? findCone(track, refId) : undefined;
  const turns = track.route.turns.filter((t) => 'cone' in t.at && t.at.cone === cone.id).length;
  const others = track.cones.filter((c) => c.id !== cone.id);

  return (
    <div className="editor">
      <label className="field">
        <span>{S.label}</span>
        <input
          key={cone.label}
          defaultValue={cone.label ?? ''}
          onBlur={(e) => st().apply((t) => updateCone(t, cone.id, { label: e.target.value.trim() || undefined }))}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </label>
      <div className="row2">
        <NumberField label="x" unit={S.u.m} value={cone.x} onCommit={(x) => st().apply((t) => updateCone(t, cone.id, { x }))} />
        <NumberField label="y" unit={S.u.m} value={cone.y} onCommit={(y) => st().apply((t) => updateCone(t, cone.id, { y }))} />
      </div>
      <label className="field">
        <span>{S.relativeTo}</span>
        <select value={ref ? refId : ''} onChange={(e) => setRefId(e.target.value)}>
          <option value="">{S.relativeNone}</option>
          {others.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label || c.id}
            </option>
          ))}
        </select>
      </label>
      {ref && (
        <div className="row2">
          <NumberField
            label="Δx"
            unit={S.u.m}
            value={cone.x - ref.x}
            onCommit={(dx) => st().apply((t) => placeRelative(t, cone.id, ref.id, dx, cone.y - ref.y))}
          />
          <NumberField
            label="Δy"
            unit={S.u.m}
            value={cone.y - ref.y}
            onCommit={(dy) => st().apply((t) => placeRelative(t, cone.id, ref.id, cone.x - ref.x, dy))}
          />
        </div>
      )}
      {turns > 0 && <p className="muted small">{S.turnsUsing(turns)}</p>}
      <button
        className="danger"
        onClick={() => {
          st().apply((t) => deleteCone(t, cone.id));
          st().select(null);
        }}
      >
        {S.deleteCone}
      </button>
    </div>
  );
}

function GateEditor({ gate, gateKey, hasFinish }: { gate: Gate; gateKey: GateKey; hasFinish: boolean }) {
  const st = useEditor.getState;
  const set = (patch: Partial<Gate>) => st().apply((t) => updateGate(t, gateKey, patch));
  const title = gateKey === 'finish' ? S.finishGate : hasFinish ? S.startGate : S.startFinishGate;
  const types = (Object.keys(S.gateTypes) as GateType[]).filter((k) => gateKey === 'start' || k !== 'box6-lanes');

  return (
    <div className="editor">
      <h3>{title}</h3>
      <label className="field">
        <span>{S.gateType}</span>
        <select value={gate.type} onChange={(e) => set({ type: e.target.value as GateType })}>
          {types.map((k) => (
            <option key={k} value={k}>
              {S.gateTypes[k]}
            </option>
          ))}
        </select>
      </label>
      <div className="row2">
        <NumberField label={S.width} unit={S.u.m} min={0.5} max={20} value={gate.width} onCommit={(width) => set({ width })} />
        {gate.type !== 'line2' && <NumberField label={S.depth} unit={S.u.m} min={0.5} max={20} value={gate.depth} onCommit={(depth) => set({ depth })} />}
      </div>
      <div className="row2">
        <NumberField label="x" unit={S.u.m} value={gate.x} onCommit={(x) => set({ x })} />
        <NumberField label="y" unit={S.u.m} value={gate.y} onCommit={(y) => set({ y })} />
      </div>
      <NumberField label={S.rotation} unit="°" step={15} digits={1} value={toUiDeg(gate.rotation)} onCommit={(d) => set({ rotation: fromUiDeg(d) })} />
      {gate.type === 'box6-lanes' && gateKey === 'start' && (
        <label className="field">
          <span>{S.startLane}</span>
          <select value={gate.startLane ?? 'right'} onChange={(e) => set({ startLane: e.target.value as 'left' | 'right' })}>
            <option value="left">{S.lanes.left}</option>
            <option value="right">{S.lanes.right}</option>
          </select>
        </label>
      )}
      {gateKey === 'finish' && (
        <button
          className="danger"
          onClick={() => {
            st().apply(removeFinish);
            st().select(null);
          }}
        >
          {S.removeFinish}
        </button>
      )}
    </div>
  );
}
