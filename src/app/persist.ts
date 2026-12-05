/** Autosave the current track to localStorage, and restore it on start. */
import { parseTrack, serializeTrack } from '../model/schema';
import type { Track } from '../model/types';
import { useEditor } from './store';

const KEY = 'gymkhana.track.v1';

export function restoreTrack(): Track | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseTrack(raw) : null;
  } catch {
    return null;
  }
}

export function startAutosave(delayMs = 400): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsub = useEditor.subscribe((s, prev) => {
    if (s.track === prev.track) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, serializeTrack(useEditor.getState().track));
      } catch {
        // Storage full or disabled: autosave is best-effort.
      }
    }, delayMs);
  });
  return () => {
    clearTimeout(timer);
    unsub();
  };
}

/** Trigger a browser download of the given text. */
export function downloadText(name: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
