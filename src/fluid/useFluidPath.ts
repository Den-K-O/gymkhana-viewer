/**
 * The path the app shows and simulates: the geometric path while the fluid line is being
 * solved (or when fluidity is 0), the fluid line once the worker returns it.
 *
 * While only fluidity changes, the last fluid line for the same layout stays on screen
 * until the new one arrives, so dragging the slider does not flicker back to geometric.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Path } from '../geometry/types';
import type { Track } from '../model/types';
import { fluidKey, type FluidReply } from './service';

export type FluidStatus = 'off' | 'solving' | 'ready' | 'failed';

let worker: Worker | null = null;
let nextId = 1;
const listeners = new Set<(r: FluidReply | { id: number; error: string }) => void>();

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof Worker === 'undefined') return null;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => listeners.forEach((l) => l(e.data));
  return worker;
}

export function useFluidPath(track: Track, geo: Path): { path: Path; status: FluidStatus; ms?: number } {
  const f = track.params.fluidity;
  const active = f > 0 && geo.turns.length > 0 && !geo.issues.some((i) => i.severity === 'error');
  const key = useMemo(() => (active ? fluidKey(track) : ''), [active, track]);
  const [reply, setReply] = useState<FluidReply | null>(null);
  const [failedId, setFailedId] = useState(0);
  const latest = useRef(0);

  useEffect(() => {
    const onReply = (r: FluidReply | { id: number; error: string }) => {
      if ('error' in r) {
        if (r.id === latest.current) setFailedId(r.id);
        return;
      }
      // Older replies are still useful when they match the current layout.
      setReply((cur) => (cur && cur.id > r.id ? cur : r));
    };
    listeners.add(onReply);
    return () => void listeners.delete(onReply);
  }, []);

  useEffect(() => {
    if (!active) return;
    const w = getWorker();
    if (!w) return;
    const id = nextId++;
    latest.current = id;
    w.postMessage({ id, track });
    // `track` changes on every edit; key and f capture everything the solve depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, f]);

  if (!active) return { path: geo, status: 'off' };
  if (failedId === latest.current) return { path: geo, status: 'failed' };
  if (!reply || reply.key !== key) return { path: geo, status: 'solving' };
  return { path: reply.path, status: reply.f === Math.round(f * 1000) / 1000 ? 'ready' : 'solving', ms: reply.ms };
}
