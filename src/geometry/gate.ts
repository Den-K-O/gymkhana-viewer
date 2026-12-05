import type { Gate, Track } from '../model/types';
import { add, fromAngle, scale, type Vec } from './vec';

/** Distance of the start/finish point behind a 'line2' gate: half a bike length. */
export const LINE2_POINT_DEPTH = 1.0;

/** World-space axes of a gate: `axis` points out of the gate down the course, `right` to its right. */
export function gateFrame(g: Gate): { origin: Vec; axis: Vec; right: Vec } {
  const axis = fromAngle(g.rotation);
  return { origin: { x: g.x, y: g.y }, axis, right: { x: axis.y, y: -axis.x } };
}

/** Gate-local (lx to the right, ly forward) → world. */
export function gateToWorld(g: Gate, lx: number, ly: number): Vec {
  const f = gateFrame(g);
  return add(f.origin, add(scale(f.right, lx), scale(f.axis, ly)));
}

/** Positions of the gate's own cones, in world space. */
export function gateCones(g: Gate): Vec[] {
  const w = g.width / 2;
  const d = g.depth;
  const local: [number, number][] =
    g.type === 'line2'
      ? [
          [-w, 0],
          [w, 0],
        ]
      : g.type === 'box6-lanes'
        ? [
            [-w, 0],
            [0, 0],
            [w, 0],
            [-w, -d],
            [0, -d],
            [w, -d],
          ]
        : [
            [-w, 0],
            [w, 0],
            [-w, -d],
            [w, -d],
          ];
  return local.map(([lx, ly]) => gateToWorld(g, lx, ly));
}

type Lane = 'left' | 'right' | 'whole';

function laneSpan(g: Gate, lane: Lane): [number, number] {
  const w = g.width / 2;
  if (lane === 'left') return [-w, 0];
  if (lane === 'right') return [0, w];
  return [-w, w];
}

function pointIn(g: Gate, lane: Lane): Vec {
  const [a, b] = laneSpan(g, lane);
  const ly = g.type === 'line2' ? -LINE2_POINT_DEPTH : -g.depth / 2;
  return gateToWorld(g, (a + b) / 2, ly);
}

function frontEdge(g: Gate, lane: Lane): [Vec, Vec] {
  const [a, b] = laneSpan(g, lane);
  return [gateToWorld(g, a, 0), gateToWorld(g, b, 0)];
}

function startLane(g: Gate): Lane {
  return g.type === 'box6-lanes' ? (g.startLane ?? 'right') : 'whole';
}

function goalLaneOfStart(g: Gate): Lane {
  if (g.type !== 'box6-lanes') return 'whole';
  return (g.startLane ?? 'right') === 'right' ? 'left' : 'right';
}

export interface Terminal {
  /** Where the bike stands (start) or stops (finish). */
  point: Vec;
  /** Gate axis, pointing out of the gate. */
  axis: Vec;
  /** The opening the path must cross: the front edge of the relevant lane. */
  edge: [Vec, Vec];
  gate: Gate;
}

export function startTerminal(t: Track): Terminal {
  const g = t.start;
  const lane = startLane(g);
  return { point: pointIn(g, lane), axis: gateFrame(g).axis, edge: frontEdge(g, lane), gate: g };
}

/** Finish gate if placed, otherwise the start gate (its goal lane for 'box6-lanes'). */
export function finishTerminal(t: Track): Terminal {
  if (t.finish) {
    const g = t.finish;
    return { point: pointIn(g, 'whole'), axis: gateFrame(g).axis, edge: frontEdge(g, 'whole'), gate: g };
  }
  const g = t.start;
  const lane = goalLaneOfStart(g);
  return { point: pointIn(g, lane), axis: gateFrame(g).axis, edge: frontEdge(g, lane), gate: g };
}
