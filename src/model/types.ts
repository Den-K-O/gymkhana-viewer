/**
 * Track data model (SPEC §3). Only `Track` is stored; every path is derived.
 *
 * Coordinates: metres, origin at the centre of the start gate's front edge,
 * +y down the course (drawn up on screen), +x to the right looking down the course.
 */

/** L = left turn: cone on the rider's left, travel CCW. R = right turn: cone on the rider's right, travel CW. */
export type Dir = 'L' | 'R';

export type GateType = 'box4' | 'box6-lanes' | 'line2';

export interface Gate {
  type: GateType;
  /** Centre of the gate's front edge. */
  x: number;
  y: number;
  /** Heading of the gate axis (direction out of the gate, down the course), radians. +y = π/2. */
  rotation: number;
  width: number;
  /** 0 for 'line2'. */
  depth: number;
  /** 'box6-lanes' start gate only; the goal lane is the other one. */
  startLane?: 'left' | 'right';
}

export interface Cone {
  id: string;
  x: number;
  y: number;
  label?: string;
}

export interface Pivot {
  id: string;
  x: number;
  y: number;
}

export type TurnAt = { cone: string } | { pivot: string };

export type CentreMode = 'graze' | 'cone';

export interface Turn {
  at: TurnAt;
  dir: Dir;
  /** Extra full laps around the same centre, ≥ 0. */
  extraLaps: number;
  /** Cone turns only; default from params.defaultCentre. */
  centre?: CentreMode;
  /** Graze only: pinned direction cone→centre (radians). Absent = auto (apex rule). */
  offsetAngle?: number;
}

export interface RepeatBlock {
  /** Inclusive indices into route.turns. */
  from: number;
  to: number;
  times: number;
}

export interface SimParams {
  maxLeanDeg: number;
  accel: number;
  brake: number;
  vMax: number;
  leanRateDeg: number;
  minTransition: number;
}

export interface TrackParams {
  /** R: tightest/turn radius of the bike's path, metres. */
  turnRadius: number;
  bikeMinRadius: number;
  /** c: graze distance and cone-hit threshold, metres. */
  coneClearance: number;
  defaultCentre: CentreMode;
  /** 0 = arcs + straights, 1 = smooth, always leaned. */
  fluidity: number;
  grid: { step: number; snap: boolean };
  sim: SimParams;
}

export interface Track {
  schema: 1;
  name: string;
  start: Gate;
  /** Absent = finish in the start gate. */
  finish?: Gate;
  cones: Cone[];
  pivots: Pivot[];
  route: {
    turns: Turn[];
    repeats?: RepeatBlock[];
    printSplits?: number[];
  };
  params: TrackParams;
  print?: PrintSettings;
}

export type Paper = 'a4' | 'letter';
export type PanelsPerPage = 1 | 2 | 3 | 4 | 6;

/** Print options (SPEC §7), stored with the track. All but showPivots are optional. */
export interface PrintSettings {
  showPivots: boolean;
  paper?: Paper;
  landscape?: boolean;
  perPage?: PanelsPerPage;
  /** Line styles as well as hues, for black-and-white printers. */
  bw?: boolean;
  /** Earlier parts of the route in faint grey. */
  context?: boolean;
  /** Setup sheet (coordinates for placing cones) as the first page. */
  setupSheet?: boolean;
}
