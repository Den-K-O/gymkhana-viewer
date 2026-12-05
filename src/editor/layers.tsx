import { gateCones, gateToWorld } from '../geometry/gate';
import type { Path } from '../geometry/types';
import type { Gate, Track } from '../model/types';
import type { Bounds } from './Viewport';
import { segsToD } from './svgPath';

export const CONE_R = 0.18;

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
  if (!pts.length) return { minX: -5, minY: -4, maxX: 5, maxY: 16 };
  return {
    minX: Math.min(...pts.map((p) => p.x)) - 1,
    minY: Math.min(...pts.map((p) => p.y)) - 1,
    maxX: Math.max(...pts.map((p) => p.x)) + 1,
    maxY: Math.max(...pts.map((p) => p.y)) + 1,
  };
}

export function Grid({ b }: { b: Bounds }) {
  const pad = 20;
  const x0 = Math.floor(b.minX - pad);
  const x1 = Math.ceil(b.maxX + pad);
  const y0 = Math.floor(b.minY - pad);
  const y1 = Math.ceil(b.maxY + pad);
  const lines = [];
  for (let x = x0; x <= x1; x++)
    lines.push(<line key={`x${x}`} className={x % 5 === 0 ? 'grid major' : 'grid'} x1={x} y1={y0} x2={x} y2={y1} />);
  for (let y = y0; y <= y1; y++)
    lines.push(<line key={`y${y}`} className={y % 5 === 0 ? 'grid major' : 'grid'} x1={x0} y1={y} x2={x1} y2={y} />);
  return <g>{lines}</g>;
}

export function GateShape({ gate, kind }: { gate: Gate; kind: 'start' | 'finish' }) {
  const w = gate.width / 2;
  const d = gate.depth;
  const corners =
    gate.type === 'line2'
      ? [gateToWorld(gate, -w, 0), gateToWorld(gate, w, 0)]
      : [gateToWorld(gate, -w, 0), gateToWorld(gate, w, 0), gateToWorld(gate, w, -d), gateToWorld(gate, -w, -d)];
  const outline = corners.map((p) => `${p.x},${p.y}`).join(' ');
  const divider =
    gate.type === 'box6-lanes' ? [gateToWorld(gate, 0, 0), gateToWorld(gate, 0, -d)] : null;
  return (
    <g className={`gate ${kind}`}>
      {gate.type === 'line2' ? <polyline points={outline} /> : <polygon points={outline} />}
      {divider && <line x1={divider[0]!.x} y1={divider[0]!.y} x2={divider[1]!.x} y2={divider[1]!.y} />}
      {gateCones(gate).map((p, i) => (
        <circle key={i} className="cone gate-cone" cx={p.x} cy={p.y} r={CONE_R} />
      ))}
    </g>
  );
}

export function Cones({ track }: { track: Track }) {
  return (
    <g>
      {track.cones.map((c) => (
        <circle key={c.id} className="cone" cx={c.x} cy={c.y} r={CONE_R} />
      ))}
    </g>
  );
}

export function ConeLabels({ track, px }: { track: Track; px: number }) {
  return (
    <g className="labels">
      {track.cones.map((c) => (
        <text key={c.id} x={c.x + 10 * px} y={-c.y - 8 * px} fontSize={12 * px}>
          {c.label ?? c.id}
        </text>
      ))}
    </g>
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
      {path.turns.map((t, i) =>
        t.touch ? <circle key={i} className="touch" cx={t.touch.x} cy={t.touch.y} r={0.06} /> : null,
      )}
    </g>
  );
}
