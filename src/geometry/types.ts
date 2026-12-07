import type { CentreMode, Dir, TurnAt } from '../model/types';
import type { Vec } from './vec';

export type IssueCode =
  | 'NO_TANGENT'
  | 'START_INSIDE_CIRCLE'
  | 'FINISH_INSIDE_CIRCLE'
  | 'CONE_HIT'
  | 'START_KINK'
  | 'START_EXIT'
  | 'FINISH_ENTRY'
  | 'OUT_OF_BOUNDS'
  | 'R_BELOW_BIKE_MIN'
  | 'GRAZE_FALLBACK'
  | 'GRAZE_WIDENED'
  | 'GRAZE_OFF_ARC'
  | 'GRAZE_R_LT_C'
  | 'MISSING_REF'
  | 'FLUID_NOT_CONVERGED';

export type Severity = 'error' | 'warn' | 'info';

export interface Issue {
  code: IssueCode;
  severity: Severity;
  message: string;
  /** Index into Path.turns (expanded turns). */
  turn?: number;
  /** Index into Path.segs. */
  seg?: number;
  coneId?: string;
  /** Numbers and names for the localised text (src/app/issueText.ts); `message` is English. */
  args?: Record<string, number | string>;
}

/** A turn after repeat expansion and lap merging, with its resolved centre. */
export interface ResolvedTurn {
  /** Index of the originating entry in track.route.turns. */
  src: number;
  at: TurnAt;
  dir: Dir;
  /** +1 for L (CCW), −1 for R (CW). */
  s: 1 | -1;
  extraLaps: number;
  mode: CentreMode | 'pivot';
  /** Cone or pivot position. */
  anchor: Vec;
  /** Pinned graze direction cone→centre, if any. */
  pinned?: number;
  /** Resolved turn centre. */
  centre: Vec;
  /** Graze contact point (cone turns in graze mode). */
  touch?: Vec;
  /** Graze distance, cone to arc (graze mode): the cone clearance c, more where widened. */
  graze?: number;
}

export interface LineSeg {
  kind: 'line';
  a: Vec;
  b: Vec;
  /** Unit direction a→b (travel direction). */
  dir: Vec;
  len: number;
  /** False for fallback geometry where no real tangent exists. */
  valid: boolean;
}

export interface ArcSeg {
  kind: 'arc';
  c: Vec;
  r: number;
  /** Travel sign: +1 CCW, −1 CW. */
  s: 1 | -1;
  /** Angle of the radius vector at the arc start. */
  a0: number;
  /** Unsigned sweep including extra laps, radians. */
  sweep: number;
  /** Unsigned sweep without extra laps. */
  baseSweep: number;
  len: number;
  /** Index into Path.turns. */
  turn: number;
}

export type Seg = LineSeg | ArcSeg;

export interface Path {
  segs: Seg[];
  length: number;
  turns: ResolvedTurn[];
  issues: Issue[];
  closed: boolean;
  /** Radius actually used for the turn circles. */
  r: number;
}
