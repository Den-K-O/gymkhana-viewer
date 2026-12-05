import { useEffect } from 'react';
import { usePlayback } from './playback';

/** Advance playback time with requestAnimationFrame while playing; stop at the end. */
export function usePlaybackLoop(duration: number, active: boolean) {
  useEffect(() => {
    if (!active) {
      usePlayback.getState().setPlaying(false);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const pb = usePlayback.getState();
      if (pb.playing) {
        const t = pb.time + dt * pb.rate;
        if (t >= duration) {
          pb.setTime(duration);
          pb.setPlaying(false);
        } else pb.setTime(t);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duration, active]);

  // Keep the time inside the run when the run gets shorter.
  useEffect(() => {
    const pb = usePlayback.getState();
    if (pb.time > duration) pb.setTime(duration);
  }, [duration]);
}
