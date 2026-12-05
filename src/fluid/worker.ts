/**
 * Web Worker running the fluid-line solver off the UI thread. Latest job wins: jobs that
 * arrive while a solve runs replace each other, and only the newest is solved next.
 */
import { FluidService, type FluidJob } from './service';

// The DOM lib types `self` as Window; this file runs as a dedicated worker.
const ctx = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent<FluidJob>) => void) | null };
const service = new FluidService();
let pending: FluidJob | null = null;
let scheduled = false;

const run = () => {
  scheduled = false;
  const job = pending;
  pending = null;
  if (!job) return;
  try {
    ctx.postMessage(service.solve(job));
  } catch (err) {
    ctx.postMessage({ id: job.id, error: String(err) });
  }
};

ctx.onmessage = (e) => {
  pending = e.data;
  if (!scheduled) {
    scheduled = true;
    setTimeout(run, 0);
  }
};
