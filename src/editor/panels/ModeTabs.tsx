import { useEditor, type Mode } from '../../app/store';
import { S } from '../../app/strings';

/** Modes not built yet are shown but disabled. */
const READY: Record<Mode, boolean> = { layout: true, route: true, preview: true, print: true };

export function ModeTabs() {
  const mode = useEditor((s) => s.mode);
  return (
    <nav className="tabs">
      {(Object.keys(S.modes) as Mode[]).map((m, i) => (
        <button
          key={m}
          className={m === mode ? 'on' : ''}
          disabled={!READY[m]}
          title={READY[m] ? `${S.modes[m]} (${i + 1})` : S.modeSoon[m]}
          onClick={() => useEditor.getState().setMode(m)}
        >
          {S.modes[m]}
        </button>
      ))}
    </nav>
  );
}

export const MODE_READY = READY;
