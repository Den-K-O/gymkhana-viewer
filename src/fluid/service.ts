/**
 * Fluid-line service: solves with caching and continuation. Runs inside the Web Worker
 * (worker.ts); kept free of worker APIs so it can be tested directly.
 *
 * - Results are cached per (layout key, f), so undo and slider round-trips are instant.
 * - A solve warm-starts from the cached state of the same layout with the nearest f
 *   (continuation), which keeps consecutive slider positions close to each other.
 */
import type { Path } from '../geometry/types';
import type { Track } from '../model/types';
import { solveFluid, type FluidState } from './solver';

/** Everything the fluid line depends on except fluidity: layout, route, R, clearance, gates. */
export function fluidKey(track: Track): string {
  const { name: _n, print: _p, params, ...rest } = track;
  const { fluidity: _f, sim: _s, grid: _g, ...geom } = params;
  return JSON.stringify([rest, geom]);
}

export interface FluidJob {
  id: number;
  track: Track;
}

export interface FluidReply {
  id: number;
  key: string;
  f: number;
  path: Path;
  converged: boolean;
  ms: number;
  cached: boolean;
}

/** Largest fluidity step bridged by continuation; beyond it a fresh start is better. */
const MAX_CONTINUATION_STEP = 0.3;
const MAX_ENTRIES = 48;

interface Entry {
  key: string;
  f: number;
  path: Path;
  state: FluidState | null;
  converged: boolean;
}

export class FluidService {
  private entries: Entry[] = []; // most recent last

  solve(job: FluidJob): FluidReply {
    const t0 = performance.now();
    const key = fluidKey(job.track);
    const f = Math.round(job.track.params.fluidity * 1000) / 1000;
    const hit = this.entries.findIndex((e) => e.key === key && e.f === f);
    if (hit >= 0) {
      const e = this.entries.splice(hit, 1)[0]!;
      this.entries.push(e);
      return { id: job.id, key, f, path: e.path, converged: e.converged, ms: performance.now() - t0, cached: true };
    }
    let warm: FluidState | null = null;
    let best = MAX_CONTINUATION_STEP;
    for (const e of this.entries)
      if (e.key === key && e.state && Math.abs(e.f - f) <= best) {
        best = Math.abs(e.f - f);
        warm = e.state;
      }
    const r = solveFluid(job.track, f, { warm });
    this.entries.push({ key, f, path: r.path, state: r.state, converged: r.converged });
    if (this.entries.length > MAX_ENTRIES) this.entries.shift();
    return { id: job.id, key, f, path: r.path, converged: r.converged, ms: performance.now() - t0, cached: false };
  }
}
