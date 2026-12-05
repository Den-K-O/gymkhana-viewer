import type { Gate, SimParams, Track, TrackParams } from './types';

export const SKILL_PRESETS = {
  beginner: 3.5,
  intermediate: 2.0,
  advanced: 1.5,
} as const;

export const CLUB_SIM: SimParams = {
  maxLeanDeg: 45,
  accel: 4.0,
  brake: 6.0,
  vMax: 12,
  leanRateDeg: 180,
  minTransition: 0.3,
};

export const ELITE_SIM: SimParams = {
  maxLeanDeg: 52,
  accel: 7.0,
  brake: 8.5,
  vMax: 14,
  leanRateDeg: 240,
  minTransition: 0.3,
};

export function defaultGate(over: Partial<Gate> = {}): Gate {
  return {
    type: 'box4',
    x: 0,
    y: 0,
    rotation: Math.PI / 2,
    width: 1.5,
    depth: 3,
    ...over,
  };
}

export function defaultParams(over: Partial<TrackParams> = {}): TrackParams {
  return {
    turnRadius: SKILL_PRESETS.intermediate,
    bikeMinRadius: 1.4,
    coneClearance: 0.6,
    defaultCentre: 'graze',
    fluidity: 0.5,
    grid: { step: 0.5, snap: true },
    sim: { ...CLUB_SIM },
    ...over,
  };
}

export function emptyTrack(name = 'Untitled track'): Track {
  return {
    schema: 1,
    name,
    start: defaultGate(),
    cones: [],
    pivots: [],
    route: { turns: [] },
    params: defaultParams(),
    print: { showPivots: false },
  };
}
