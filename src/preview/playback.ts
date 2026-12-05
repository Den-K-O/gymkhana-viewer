/** Playback state for Preview mode (not part of the track, not in undo history). */
import { create } from 'zustand';

export const RATES = [0.25, 0.5, 1, 2, 4] as const;

export interface PlaybackState {
  time: number;
  playing: boolean;
  rate: number;
  follow: boolean;
  trail: boolean;
  heatmap: boolean;
  setTime: (t: number) => void;
  setPlaying: (p: boolean) => void;
  set: (patch: Partial<Pick<PlaybackState, 'rate' | 'follow' | 'trail' | 'heatmap'>>) => void;
}

export const usePlayback = create<PlaybackState>()((set) => ({
  time: 0,
  playing: false,
  rate: 1,
  follow: false,
  trail: true,
  heatmap: false,
  setTime: (time) => set({ time }),
  setPlaying: (playing) => set({ playing }),
  set: (patch) => set(patch),
}));
