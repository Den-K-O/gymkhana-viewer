/**
 * The 16 base-figure layouts (docs/reference/figures-catalogue.md) in spec coordinates.
 * Routes are included only where the scheme makes them unambiguous (GP-8); the rest are
 * to be transcribed in the editor and confirmed by the user.
 */
import { defaultGate, defaultParams } from '../defaults';
import type { Gate, Track, Turn } from '../types';
import { parseTrack } from '../schema';
import shisoRoute from './shiso-gp.track.json';

type ConeSpec = [id: string, x: number, y: number];

const LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Parse "A L, B R x2" into turns. Ids that start with "P" and digits are pivots. */
export function parseRoute(route: string): Turn[] {
  return route
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((tok) => {
      const m = /^(\w+)\s+([LR])(?:\s*[x×](\d+))?$/.exec(tok);
      if (!m) throw new Error(`Bad route token: "${tok}"`);
      const [, id, dir, laps] = m;
      const at = /^P\d+$/.test(id!) ? { pivot: id! } : { cone: id! };
      return { at, dir: dir as 'L' | 'R', extraLaps: laps ? Number(laps) - 1 : 0 };
    });
}

export function makeTrack(name: string, gate: Partial<Gate>, cones: ConeSpec[], route = ''): Track {
  return {
    schema: 1,
    name,
    start: defaultGate(gate),
    cones: cones.map(([id, x, y]) => ({ id, x, y, label: id })),
    pivots: [],
    route: { turns: parseRoute(route) },
    params: defaultParams(),
    print: { showPivots: false },
  };
}

/** Cones in a column on the axis at the given y positions, labelled A, B, C… */
const column = (...ys: number[]): ConeSpec[] => ys.map((y, i) => [LABELS[i]!, 0, y]);

export const FIGURES: Record<string, Track> = {
  gp8: makeTrack(
    'GP-8',
    { type: 'box6-lanes', width: 2, depth: 3, startLane: 'right' },
    column(3, 15),
    'A L, B R, A L, B R, A L, B R, A L, B R, A L, B R, A L',
  ),
  rotation: makeTrack('Rotation GP', { width: 2, depth: 3 }, column(3, 15)),
  lgp: makeTrack('L GP', { width: 1.5, depth: 3 }, [
    ['A', 0.75, 5],
    ['B', 0.75, 10],
    ['C', -4.25, 10],
  ]),
  umigame: makeTrack('Umigame GP', { width: 1.5, depth: 3 }, [
    ['A', 0, 4],
    ['B', -3.5, 10],
    ['C', 3.5, 10],
    ['D', 0, 16],
  ]),
  shiso: makeTrack('Shiso GP', { type: 'line2', width: 2, depth: 0 }, column(4, 8, 12, 16)),
  // The whole Shiso GP route as ridden (transcribed in the editor by the user), with the
  // U-turn centres at A and D pinned in line with the cones; tuned for R 2 m.
  shisoRoute: parseTrack(shisoRoute),
  triangle: makeTrack('Triangle GP', { width: 1.5, depth: 3 }, [
    // Gate-to-apex distance is not stated in the scheme; 3 m assumed.
    ['A', 0, 3],
    ['B', -4.5, 3 + 4.5 * Math.sqrt(3)],
    ['C', 4.5, 3 + 4.5 * Math.sqrt(3)],
  ]),
  satokana: makeTrack('Satokana GP', { width: 3, depth: 5 }, column(3, 8, 13, 18)),
  kota: makeTrack('Kota GP', { width: 2, depth: 3 }, column(3, 7, 11, 15)),
  ikkyukana: makeTrack('Ikkyukana', { width: 1, depth: 3 }, [
    ['A', -2.5, 5],
    ['B', 2.5, 5],
    ['C', -2.5, 10],
    ['D', 2.5, 10],
    ['E', -2.5, 15],
    ['F', 2.5, 15],
  ]),
  switchLink: makeTrack('High-Speed Switch & Link GP', { width: 2, depth: 3 }, [
    ['A', -2.5, 5],
    ['B', 2.5, 5],
    ['C', -2.5, 10],
    ['D', 2.5, 10],
    ['E', -2.5, 15],
    ['F', 2.5, 15],
    ['G', 0, 20],
  ]),
  arrow: makeTrack('Arrow GP', { width: 2, depth: 3 }, [
    ['A', 0, 3],
    ['B', -4, 12],
    ['C', 4, 12],
    ['D', 0, 17],
  ]),
  double8: makeTrack('Double GP', { width: 2, depth: 3 }, column(3, 15)),
  tuna: makeTrack('TUNA GP', { type: 'box6-lanes', width: 2, depth: 5, startLane: 'right' }, [
    ['A', 0, 3],
    ['B', 0, 12],
    ['C', -4, 15],
    ['D', 4, 15],
  ]),
  kay: makeTrack('KAY GP', { width: 2, depth: 3 }, column(3, 7, 11, 15)),
};

// Umigame GP2 / GP3 share the Umigame layout.
FIGURES.umigame2 = { ...FIGURES.umigame!, name: 'Umigame GP2' };
FIGURES.umigame3 = { ...FIGURES.umigame!, name: 'Umigame GP3' };
