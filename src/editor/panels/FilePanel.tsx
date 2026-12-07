import { useRef } from 'react';
import { downloadText } from '../../app/persist';
import { useEditor } from '../../app/store';
import { S } from '../../app/strings';
import { emptyTrack } from '../../model/defaults';
import { FIGURES } from '../../model/fixtures/figures';
import { rename } from '../../model/ops';
import { parseTrack, serializeTrack, trackFileName } from '../../model/schema';

export function FilePanel() {
  const track = useEditor((s) => s.track);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const fileInput = useRef<HTMLInputElement>(null);
  const st = useEditor.getState;

  const hasContent = track.cones.length > 0 || track.route.turns.length > 0;
  const confirmReplace = (msg: string) => !hasContent || window.confirm(msg);

  return (
    <section className="section">
      <label className="field">
        <span>{S.trackName}</span>
        <input
          key={track.name}
          defaultValue={track.name}
          onBlur={(e) => st().apply((t) => rename(t, e.target.value.trim() || t.name))}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </label>
      <div className="row file-row">
        <button onClick={() => confirmReplace(S.confirmNew) && st().load(emptyTrack(S.untitled))}>{S.newTrack}</button>
        <button onClick={() => fileInput.current?.click()}>{S.open}</button>
        <button onClick={() => downloadText(trackFileName(track), serializeTrack(track))}>{S.save}</button>
        <span className="spacer" />
        <button title={`${S.undo} (Ctrl+Z)`} disabled={!canUndo} onClick={() => st().undo()}>
          ↶
        </button>
        <button title={`${S.redo} (Ctrl+Shift+Z)`} disabled={!canRedo} onClick={() => st().redo()}>
          ↷
        </button>
      </div>
      <select
        className="examples"
        value=""
        onChange={(e) => {
          const fig = FIGURES[e.target.value];
          if (fig && confirmReplace(S.confirmReplace)) st().load(structuredClone(fig));
        }}
      >
        <option value="">{S.examples}</option>
        {Object.entries(FIGURES).map(([k, t]) => (
          <option key={k} value={k}>
            {t.name}
          </option>
        ))}
      </select>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const t = parseTrack(await f.text());
            if (confirmReplace(S.confirmReplace)) st().load(t);
          } catch (err) {
            window.alert(S.openFailed(err instanceof Error ? err.message : String(err)));
          }
        }}
      />
    </section>
  );
}
