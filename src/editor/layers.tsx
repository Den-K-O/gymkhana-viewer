import { gateCones, gateToWorld } from '../geometry/gate';
import type { Path } from '../geometry/types';
import type { GateKey } from '../model/ops';
import type { Gate, Track } from '../model/types';
import { rotateHandle } from './hitTest';
import { segsToD } from './svgPath';
import type { Bounds, View } from './useView';

/** Drawn cone radius (a 45 cm cone's base is about 0.25–0.35 m across). */
export const CONE_R = 0.16;

export function trackBounds(track: Track, path?: Path): Bounds {
  const pts = [
    ...track.cones.map((c) => ({ x: c.x, y: c.y })),
    ...gateCones(track.start),
    ...(track.finish ? gateCones(track.finish) : []),
  ];
  for (const s of path?.segs ?? []) {
    if (s.kind === 'line') pts.push(s.a, s.b);
    else pts.push({ x: s.c.x - s.r, y: s.c.y - s.r }, { x: s.c.x + s.r, y: s.c.y + s.r });
  }
  const b = {
    minX: Math.min(...pts.map((p) => p.x)) - 1,
    minY: Math.min(...pts.map((p) => p.y)) - 1,
    maxX: Math.max(...pts.map((p) => p.x)) + 1,
    maxY: Math.max(...pts.map((p) => p.y)) + 1,
  };
  // Keep a sensible minimum area so an empty track doesn't zoom in absurdly.
  if (b.maxX - b.minX < 10) {
    const m = (b.minX + b.maxX) / 2;
    b.minX = m - 5;
    b.maxX = m + 5;
  }
  if (b.maxY - b.minY < 20) b.maxY = b.minY + 20;
  return b;
}

/** Grid over the visible area. Minor lines disappear when they would be denser than 6 px. */
export function Grid({ view, w, h }: { view: View; w: number; h: number }) {
  const minor = view.zoom >= 6 ? 1 : 5;
  const major = minor === 1 ? 5 : 25;
  const hw = w / 2 / view.zoom;
  const hh = h / 2 / view.zoom;
  const x0 = Math.floor((view.cx - hw) / minor) * minor;
  const x1 = Math.ceil((view.cx + hw) / minor) * minor;
  const y0 = Math.floor((view.cy - hh) / minor) * minor;
  const y1 = Math.ceil((view.cy + hh) / minor) * minor;
  const lines = [];
  for (let x = x0; x <= x1; x += minor)
    lines.push(<line key={`x${x}`} className={x % major === 0 ? 'grid major' : 'grid'} x1={x} y1={y0} x2={x} y2={y1} />);
  for (let y = y0; y <= y1; y += minor)
    lines.push(<line key={`y${y}`} className={y % major === 0 ? 'grid major' : 'grid'} x1={x0} y1={y} x2={x1} y2={y} />);
  return (
    <g>
      {lines}
      <line className="grid axis" x1={0} y1={y0} x2={0} y2={y1} />
    </g>
  );
}

interface GateProps {
  gate: Gate;
  gateKey: GateKey;
  selected: boolean;
  hovered: boolean;
}

export function GateShape({ gate, gateKey, selected, hovered }: GateProps) {
  const w = gate.width / 2;
  const d = gate.depth;
  const corners =
    gate.type === 'line2'
      ? [gateToWorld(gate, -w, 0), gateToWorld(gate, w, 0)]
      : [gateToWorld(gate, -w, 0), gateToWorld(gate, w, 0), gateToWorld(gate, w, -d), gateToWorld(gate, -w, -d)];
  const outline = corners.map((p) => `${p.x},${p.y}`).join(' ');
  const divider = gate.type === 'box6-lanes' ? [gateToWorld(gate, 0, 0), gateToWorld(gate, 0, -d)] : null;
  const cls = `gate ${gateKey}${selected ? ' selected' : ''}${hovered ? ' hovered' : ''}`;
  return (
    <g className={cls}>
      {gate.type === 'line2' ? <polyline points={outline} /> : <polygon points={outline} />}
      {divider && <line x1={divider[0]!.x} y1={divider[0]!.y} x2={divider[1]!.x} y2={divider[1]!.y} />}
      {gateCones(gate).map((p, i) => (
        <circle key={i} className="cone gate-cone" cx={p.x} cy={p.y} r={CONE_R} />
      ))}
    </g>
  );
}

export function RotateHandle({ gate, px }: { gate: Gate; px: number }) {
  const h = rotateHandle(gate);
  const o = gateToWorld(gate, 0, 0);
  return (
    <g className="rotate-handle">
      <line x1={o.x} y1={o.y} x2={h.x} y2={h.y} />
      <circle cx={h.x} cy={h.y} r={6 * px} />
    </g>
  );
}

export function Cones({ track, selectedId, hoverId, px }: { track: Track; selectedId?: string; hoverId?: string; px: number }) {
  // Never draw cones smaller than a few pixels, so they stay clickable when zoomed out.
  const r = Math.max(CONE_R, 4 * px);
  return (
    <g>
      {track.cones.map((c) => (
        <circle
          key={c.id}
          className={`cone${c.id === selectedId ? ' selected' : ''}${c.id === hoverId ? ' hovered' : ''}`}
          cx={c.x}
          cy={c.y}
          r={r}
        />
      ))}
    </g>
  );
}

/** Labels are drawn outside the flipped group, so world (x, y) is placed at (x, −y). */
export function Labels({ track, px }: { track: Track; px: number }) {
  return (
    <g className="labels">
      {track.cones.map((c) => (
        <text key={c.id} x={c.x + 9 * px} y={-c.y - 7 * px} fontSize={12 * px}>
          {c.label ?? ''}
        </text>
      ))}
      <GateLabel gate={track.start} text={track.finish ? 'S' : 'S/G'} px={px} />
      {track.finish && <GateLabel gate={track.finish} text="G" px={px} />}
    </g>
  );
}

function GateLabel({ gate, text, px }: { gate: Gate; text: string; px: number }) {
  const p = gateToWorld(gate, 0, gate.type === 'line2' ? -0.6 : -gate.depth / 2);
  return (
    <text x={p.x} y={-p.y + 4 * px} fontSize={11 * px} textAnchor="middle" className="gate-label">
      {text}
    </text>
  );
}

export function PathShape({ path }: { path: Path }) {
  const invalid = path.segs.filter((s) => s.kind === 'line' && !s.valid);
  return (
    <g className="path">
      <path className="route" d={segsToD(path.segs)} />
      {invalid.map((s, i) => (
        <path key={i} className="route invalid" d={segsToD([s])} />
      ))}
      {path.turns.map((t, i) => (t.touch ? <circle key={i} className="touch" cx={t.touch.x} cy={t.touch.y} r={0.06} /> : null))}
    </g>
  );
}

export function ScaleBar({ view, w, h }: { view: View; w: number; h: number }) {
  const target = 100 / view.zoom;
  const nice = [0.5, 1, 2, 5, 10, 20, 50, 100].find((n) => n >= target) ?? 100;
  const px = 1 / view.zoom;
  const x0 = view.cx - w / 2 / view.zoom + 16 * px;
  const y0 = -view.cy + h / 2 / view.zoom - 40 * px;
  return (
    <g className="scalebar">
      <line x1={x0} y1={y0} x2={x0 + nice} y2={y0} />
      <line x1={x0} y1={y0 - 4 * px} x2={x0} y2={y0 + 4 * px} />
      <line x1={x0 + nice} y1={y0 - 4 * px} x2={x0 + nice} y2={y0 + 4 * px} />
      <text x={x0 + nice / 2} y={y0 - 6 * px} fontSize={12 * px} textAnchor="middle">
        {nice} m
      </text>
    </g>
  );
}
