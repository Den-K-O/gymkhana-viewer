import { useEffect, useMemo } from 'react';
import { EditorCanvas } from '../editor/EditorCanvas';
import { FilePanel } from '../editor/panels/FilePanel';
import { IssuesPanel } from '../editor/panels/IssuesPanel';
import { MODE_READY, ModeTabs } from '../editor/panels/ModeTabs';
import { ParamsPanel } from '../editor/panels/ParamsPanel';
import { SelectionPanel } from '../editor/panels/SelectionPanel';
import { buildPath } from '../geometry/route';
import { FIGURES } from '../model/fixtures/figures';
import { deleteCone, removeFinish, setParams } from '../model/ops';
import { restoreTrack, startAutosave } from './persist';
import { useEditor, type Mode } from './store';
import { S } from './strings';

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

function onKey(e: KeyboardEvent) {
  if (isTyping(e.target)) return;
  const st = useEditor.getState();
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (mod && key === 'z') {
    e.preventDefault();
    if (e.shiftKey) st.redo();
    else st.undo();
  } else if (mod && key === 'y') {
    e.preventDefault();
    st.redo();
  } else if (mod) {
    return;
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && st.mode === 'layout' && st.selection) {
    e.preventDefault();
    const sel = st.selection;
    if (sel.kind === 'cone') st.apply((t) => deleteCone(t, sel.id));
    else if (sel.key === 'finish') st.apply(removeFinish);
    else return;
    st.select(null);
  } else if (e.key === 'Escape') {
    st.select(null);
    st.setTool('select');
  } else if (key === 'g') {
    st.apply((t) => setParams(t, { grid: { ...t.params.grid, snap: !t.params.grid.snap } }));
  } else if (e.key === '1' || e.key === '2' || e.key === '3') {
    const m = (['layout', 'route', 'preview'] as Mode[])[+e.key - 1]!;
    if (MODE_READY[m]) st.setMode(m);
  }
}

export function App() {
  const track = useEditor((s) => s.track);
  const path = useMemo(() => buildPath(track), [track]);
  const hasRoute = track.route.turns.length > 0;

  useEffect(() => {
    useEditor.getState().load(restoreTrack() ?? structuredClone(FIGURES.gp8!));
    const stop = startAutosave();
    window.addEventListener('keydown', onKey);
    return () => {
      stop();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="app">
      <aside className="panel">
        <h1>{S.appTitle}</h1>
        <ModeTabs />
        <FilePanel />
        <SelectionPanel />
        <ParamsPanel />
        <IssuesPanel path={path} hasRoute={hasRoute} />
      </aside>
      <main className="stage">
        <EditorCanvas path={path} showPath={hasRoute} />
      </main>
    </div>
  );
}
