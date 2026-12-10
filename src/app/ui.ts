/**
 * Display state that is not part of the track or its history: the side panel and, on
 * small screens, the bottom sheet that replaces it.
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';

/** Bottom sheet heights on small screens: tabs only, half the screen, nearly full. */
export type Sheet = 'peek' | 'half' | 'full';
export const SHEETS: readonly Sheet[] = ['peek', 'half', 'full'];

/** Below this width (or on a touch-only device in portrait) the panel becomes a bottom sheet. */
export const MOBILE_QUERY = '(max-width: 720px), (pointer: coarse) and (max-width: 1024px) and (orientation: portrait)';
/** Touch is the main input: bigger controls, touch hints. */
export const COARSE_QUERY = '(pointer: coarse)';

const KEY = 'gymkhana.panelOpen';

function savedOpen(): boolean {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
}

export interface UiState {
  /** Desktop: the side panel is expanded. */
  panelOpen: boolean;
  /** Small screens: the bottom sheet height. */
  sheet: Sheet;
  setPanelOpen: (open: boolean) => void;
  setSheet: (s: Sheet) => void;
}

export const useUi = create<UiState>()((set) => ({
  panelOpen: typeof localStorage === 'undefined' ? true : savedOpen(),
  sheet: 'peek',
  setPanelOpen: (panelOpen) => {
    try {
      localStorage.setItem(KEY, panelOpen ? '1' : '0');
    } catch {
      // Storage disabled: the choice lasts for the session.
    }
    set({ panelOpen });
  },
  setSheet: (sheet) => set({ sheet }),
}));

/**
 * The sheet after a swipe on its handle of `dy` pixels (negative = up). A short tap
 * opens a peeking sheet to half and closes an open one.
 */
export function nextSheet(cur: Sheet, dy: number, slop = 12): Sheet {
  const i = SHEETS.indexOf(cur);
  if (Math.abs(dy) <= slop) return cur === 'peek' ? 'half' : 'peek';
  return SHEETS[Math.max(0, Math.min(SHEETS.length - 1, i + (dy < 0 ? 1 : -1)))]!;
}

/** Whether a CSS media query matches, kept up to date. */
export function useMedia(query: string): boolean {
  const get = () => typeof matchMedia !== 'undefined' && matchMedia(query).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    const mq = matchMedia(query);
    const fn = () => setOn(mq.matches);
    fn();
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [query]);
  return on;
}
