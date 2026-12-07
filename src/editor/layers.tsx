import { gateCones, gateToWorld } from '../geometry/gate';
import { sampleAt, segOffsets } from '../geometry/sample';
import type { ArcSeg, Path, ResolvedTurn } from '../geometry/types';
import { add, fromAngle, norm, scale, sub, type Vec } from '../geometry/vec';
import type { GateKey } from '../model/ops';
import type { Gate, Track } from '../model/types';
import { S } from '../app/strings';
import { rotateHandle } from './hitTest';
import { segsToD } from './svgPath';
import type { Bounds, View } from './useView';

/** Drawn cone radius (a 45 cm cone's base is about 0.25–0.35 m across). */
export const CONE_R = 0.16;

/** Points bounding an arc: its ends and the axis extremes its sweep passes. */
export function arcExtent(s: ArcSeg): Vec[] {
  const at = (a: number) => ({ x: s.c.x + s.r * Math.cos(a), y: s.c.y + s.r * Math.sin(a) });
  const a1 = s.a0 + s.s * s.sweep;
  const out = [at(s.a0), at(a1)];
  if (s.sweep >= 2 * Math.PI) return [...out, at(0), at(Math.PI / 2), at(Math.PI), at(-Math.PI / 2)];
  const lo = Math.min(s.a0, a1);
  const hi = Math.max(s.a0, a1);
  for (let q = Math.ceil(lo / (Math.PI / 2)); q * (Math.PI / 2) <= hi; q++) out.push(at(q * (Math.PI / 2)));
  return out;
}

export function trackBounds(track: Track, path?: Path): Bounds {
  const pts = [
    ...track.cones.map((c) => ({ x: c.x, y: c.y })),
    ...track.pivots.map((c) => ({ x: c.x, y: c.y })),
    ...gateCones(track.start),
    ...(track.finish ? gateCones(track.finish) : []),
  ];
  for (const s of path?.segs ?? []) {
    if (s.kind === 'line') pts.push(s.a, s.b);
    else pts.push(...arcExtent(s));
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
      {track.pivots.map((q) => (
        <text key={q.id} className="pivot-label" x={q.x + 7 * px} y={-q.y + 12 * px} fontSize={10 * px}>
          {q.id}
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

/** Turn of each segment: an arc's own turn; a line belongs to the turn it leads into (the final line to the last turn). */
export function segTurns(path: Path): number[] {
  const out = new Array<number>(path.segs.length);
  let next = Math.max(0, path.turns.length - 1);
  for (let i = path.segs.length - 1; i >= 0; i--) {
    const seg = path.segs[i]!;
    if (seg.kind === 'arc') next = seg.turn;
    out[i] = next;
  }
  return out;
}

/**
 * Route-mode fade (per segment): the focus turn and the one next to it are solid, each
 * turn further away is lighter, down to a floor so the whole route stays visible.
 */
export function fadeBySeg(path: Path, focus: number): number[] {
  return segTurns(path).map((k) => {
    const age = Math.abs(k - focus);
    return age <= 1 ? 1 : Math.max(0.15, 1 - 0.2 * (age - 1));
  });
}

export function PathShape({ path, opacity }: { path: Path; opacity?: number[] }) {
  const invalid = path.segs.filter((s) => s.kind === 'line' && !s.valid);
  // Runs of segments with equal opacity, one <path> each.
  const runs: { from: number; to: number; o: number }[] = [];
  if (opacity)
    path.segs.forEach((_, i) => {
      const o = opacity[i] ?? 1;
      const last = runs[runs.length - 1];
      if (last && last.o === o) last.to = i + 1;
      else runs.push({ from: i, to: i + 1, o });
    });
  return (
    <g className="path">
      {opacity ? (
        runs.map((r) => <path key={r.from} className="route" style={r.o < 1 ? { opacity: r.o } : undefined} d={segsToD(path.segs.slice(r.from, r.to))} />)
      ) : (
        <path className="route" d={segsToD(path.segs)} />
      )}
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
        {nice} {S.u.m}
      </text>
    </g>
  );
}

/** Direction chevrons every `every` metres along the path, sized in screen pixels. */
export function Arrows({ path, px, every = 3, opacity }: { path: Path; px: number; every?: number; opacity?: number[] }) {
  if (path.length < every) return null;
  const off = segOffsets(path);
  const out: React.ReactNode[] = [];
  const a = 5 * px;
  for (let s = every / 2; s < path.length; s += every) {
    const { p, heading, seg } = sampleAt(path, s, off);
    const o = opacity?.[seg] ?? 1;
    const c = Math.cos(heading);
    const n = Math.sin(heading);
    // chevron: two strokes meeting at the tip
    const tip = { x: p.x + c * a, y: p.y + n * a };
    const l = { x: p.x - c * a - n * a, y: p.y - n * a + c * a };
    const r = { x: p.x - c * a + n * a, y: p.y - n * a - c * a };
    out.push(<polyline key={s} style={o < 1 ? { opacity: o } : undefined} points={`${l.x},${l.y} ${tip.x},${tip.y} ${r.x},${r.y}`} />);
  }
  return <g className="arrows">{out}</g>;
}

export function Pivots({ track, px, selectedIds }: { track: Track; px: number; selectedIds?: Set<string> }) {
  const a = 5 * px;
  return (
    <g className="pivots">
      {track.pivots.map((q) => (
        <g key={q.id} className={selectedIds?.has(q.id) ? 'pivot selected' : 'pivot'}>
          <polygon points={`${q.x},${q.y + a} ${q.x + a},${q.y} ${q.x},${q.y - a} ${q.x - a},${q.y}`} />
        </g>
      ))}
    </g>
  );
}

/** Highlight the arcs of the selected turns. */
export function TurnHighlight({ path, srcFrom, srcTo }: { path: Path; srcFrom: number; srcTo: number }) {
  const segs = path.segs.filter((s) => {
    if (s.kind !== 'arc') return false;
    const t = path.turns[s.turn];
    return !!t && t.src >= srcFrom && t.src <= srcTo;
  });
  return <path className="turn-highlight" d={segsToD(segs)} />;
}

/** The graze centre handle (+) of a turn, with a line from the cone. */
/**
 * Where the graze handle is drawn and grabbed: R − c from the cone along the centre's
 * direction, so it stays put when the solver widens the graze (centre nearer the cone).
 */
export function handlePoint(turn: ResolvedTurn, R: number, c: number): Vec {
  const d = sub(turn.centre, turn.anchor);
  const u = Math.hypot(d.x, d.y) > 1e-9 ? norm(d) : fromAngle(turn.pinned ?? 0);
  return add(turn.anchor, scale(u, Math.max(0, R - c)));
}

export function CentreHandle({ turn, px, pinned, at }: { turn: ResolvedTurn; px: number; pinned: boolean; at: Vec }) {
  const c = at;
  const a = 6 * px;
  const widened = Math.hypot(turn.centre.x - at.x, turn.centre.y - at.y) > 1e-6;
  return (
    <g className={pinned ? 'centre-handle pinned' : 'centre-handle'}>
      <line className="spoke" x1={turn.anchor.x} y1={turn.anchor.y} x2={c.x} y2={c.y} />
      {widened && <circle className="actual" cx={turn.centre.x} cy={turn.centre.y} r={a * 0.5} />}
      <circle cx={c.x} cy={c.y} r={a * 1.2} />
      <line x1={c.x - a} y1={c.y} x2={c.x + a} y2={c.y} />
      <line x1={c.x} y1={c.y - a} x2={c.x} y2={c.y + a} />
    </g>
  );
}

/** Ghost of the candidate turn in Route mode: the line in and the arc, then the line out (dashed). */
export function Ghost({ path, main, out, invalid, anchor, newPivot, px }: {
  path: Path;
  main: number[];
  out: number[];
  invalid: boolean;
  anchor: Vec;
  newPivot: boolean;
  px: number;
}) {
  const pick = (ix: number[]) => ix.map((i) => path.segs[i]!).filter(Boolean);
  const a = 5 * px;
  return (
    <g className={invalid ? 'ghost invalid' : 'ghost'}>
      <path className="ghost-main" d={segsToD(pick(main))} />
      <path className="ghost-out" d={segsToD(pick(out))} />
      {newPivot ? (
        <polygon className="ghost-pivot" points={`${anchor.x},${anchor.y + a} ${anchor.x + a},${anchor.y} ${anchor.x},${anchor.y - a} ${anchor.x - a},${anchor.y}`} />
      ) : (
        <circle className="ghost-anchor" cx={anchor.x} cy={anchor.y} r={9 * px} />
      )}
    </g>
  );
}

/** Rings around cones named by error issues (e.g. CONE_HIT). */
export function IssueMarkers({ track, path, px }: { track: Track; path: Path; px: number }) {
  const ids = new Set(path.issues.filter((i) => i.coneId && i.severity !== 'info').map((i) => i.coneId!));
  return (
    <g className="issue-markers">
      {track.cones
        .filter((c) => ids.has(c.id))
        .map((c) => (
          <circle key={c.id} cx={c.x} cy={c.y} r={11 * px} />
        ))}
    </g>
  );
}
