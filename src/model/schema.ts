/** Versioned load / save of tracks. Loading validates shapes and fills defaults. */
import { defaultGate, defaultParams } from './defaults';
import type { Gate, PanelsPerPage, PrintSettings, Track, Turn } from './types';

export class TrackFormatError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, path: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new TrackFormatError(`${path} must be a number`);
  return v;
};
const str = (v: unknown, path: string): string => {
  if (typeof v !== 'string') throw new TrackFormatError(`${path} must be a string`);
  return v;
};

function parseGate(v: unknown, path: string): Gate {
  if (!isObj(v)) throw new TrackFormatError(`${path} must be an object`);
  const type = v.type ?? 'box4';
  if (type !== 'box4' && type !== 'box6-lanes' && type !== 'line2') throw new TrackFormatError(`${path}.type is not a gate type`);
  const g = defaultGate({
    type,
    x: num(v.x ?? 0, `${path}.x`),
    y: num(v.y ?? 0, `${path}.y`),
    rotation: num(v.rotation ?? Math.PI / 2, `${path}.rotation`),
    width: num(v.width ?? 1.5, `${path}.width`),
    depth: num(v.depth ?? (type === 'line2' ? 0 : 3), `${path}.depth`),
  });
  if (v.startLane === 'left' || v.startLane === 'right') g.startLane = v.startLane;
  return g;
}

function parseTurn(v: unknown, i: number): Turn {
  const path = `route.turns[${i}]`;
  if (!isObj(v) || !isObj(v.at)) throw new TrackFormatError(`${path} must have an "at" object`);
  const at = typeof v.at.cone === 'string' ? { cone: v.at.cone } : typeof v.at.pivot === 'string' ? { pivot: v.at.pivot } : null;
  if (!at) throw new TrackFormatError(`${path}.at must name a cone or pivot`);
  if (v.dir !== 'L' && v.dir !== 'R') throw new TrackFormatError(`${path}.dir must be "L" or "R"`);
  const t: Turn = { at, dir: v.dir, extraLaps: Math.max(0, Math.floor(num(v.extraLaps ?? 0, `${path}.extraLaps`))) };
  if (v.centre === 'graze' || v.centre === 'cone') t.centre = v.centre;
  if (typeof v.offsetAngle === 'number') t.offsetAngle = v.offsetAngle;
  return t;
}

export function parseTrack(input: unknown): Track {
  const v = typeof input === 'string' ? (JSON.parse(input) as unknown) : input;
  if (!isObj(v)) throw new TrackFormatError('A track must be a JSON object');
  if (v.schema !== 1) throw new TrackFormatError(`Unsupported track schema: ${String(v.schema)}`);
  const cones = (Array.isArray(v.cones) ? v.cones : []).map((c, i) => {
    if (!isObj(c)) throw new TrackFormatError(`cones[${i}] must be an object`);
    const cone = { id: str(c.id, `cones[${i}].id`), x: num(c.x, `cones[${i}].x`), y: num(c.y, `cones[${i}].y`) } as Track['cones'][number];
    if (typeof c.label === 'string') cone.label = c.label;
    return cone;
  });
  const pivots = (Array.isArray(v.pivots) ? v.pivots : []).map((p, i) => {
    if (!isObj(p)) throw new TrackFormatError(`pivots[${i}] must be an object`);
    return { id: str(p.id, `pivots[${i}].id`), x: num(p.x, `pivots[${i}].x`), y: num(p.y, `pivots[${i}].y`) };
  });
  const r = isObj(v.route) ? v.route : {};
  const turns = (Array.isArray(r.turns) ? r.turns : []).map(parseTurn);
  const route: Track['route'] = { turns };
  if (Array.isArray(r.repeats))
    route.repeats = r.repeats.map((b, i) => {
      if (!isObj(b)) throw new TrackFormatError(`route.repeats[${i}] must be an object`);
      return { from: num(b.from, 'repeat.from'), to: num(b.to, 'repeat.to'), times: num(b.times, 'repeat.times') };
    });
  if (Array.isArray(r.printSplits)) route.printSplits = r.printSplits.map((x, i) => num(x, `route.printSplits[${i}]`));

  const base = defaultParams();
  const p = isObj(v.params) ? v.params : {};
  const params = {
    ...base,
    // Unknown keys and values of the wrong type fall back to the defaults.
    ...Object.fromEntries(
      Object.entries(p).filter(([k, val]) => k in base && k !== 'grid' && k !== 'sim' && typeof val === typeof base[k as keyof typeof base]),
    ),
    grid: { ...base.grid, ...(isObj(p.grid) ? p.grid : {}) },
    sim: { ...base.sim, ...(isObj(p.sim) ? p.sim : {}) },
  } as Track['params'];

  const track: Track = {
    schema: 1,
    name: typeof v.name === 'string' ? v.name : 'Untitled track',
    start: parseGate(v.start ?? {}, 'start'),
    cones,
    pivots,
    route,
    params,
    print: parsePrint(v.print),
  };
  if (v.finish !== undefined && v.finish !== null) track.finish = parseGate(v.finish, 'finish');
  return track;
}

function parsePrint(v: unknown): PrintSettings {
  const out: PrintSettings = { showPivots: isObj(v) && v.showPivots === true };
  if (!isObj(v)) return out;
  if (v.paper === 'a4' || v.paper === 'letter') out.paper = v.paper;
  if (typeof v.landscape === 'boolean') out.landscape = v.landscape;
  if ([1, 2, 3, 4, 6].includes(v.perPage as number)) out.perPage = v.perPage as PanelsPerPage;
  for (const k of ['bw', 'context', 'setupSheet'] as const) if (typeof v[k] === 'boolean') out[k] = v[k];
  return out;
}

export function serializeTrack(track: Track): string {
  return JSON.stringify(track, null, 2);
}

/** File-name friendly version of the track name. */
export function trackFileName(track: Track): string {
  const base = track.name.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'track';
  return `${base}.track.json`;
}
