/**
 * On-screen buttons over the canvas: every keyboard-only command as a button, so the
 * editor works on a touch screen. The buttons shown depend on the mode and selection.
 */
import { useRef, type ReactNode } from 'react';
import { deleteSelection, deleteTarget, flipSelectedTurn, runTime, selectedTurns, toggleSnap, toggleTurnCentre } from '../app/actions';
import { useEditor } from '../app/store';
import { S } from '../app/strings';
import { usePlayback } from '../preview/playback';
import { togglePlay } from '../preview/PreviewPanel';

function Btn({ title, on, disabled, wide, onClick, children }: { title: string; on?: boolean; disabled?: boolean; wide?: boolean; onClick: () => void; children: ReactNode }) {
  // Touch and pen act on lifting inside the button: the browser may drop the click that
  // follows a tap (for instance just after a drag on the canvas). The click is then ignored.
  const lifted = useRef(0);
  return (
    <button
      type="button"
      className={`${on ? 'on' : ''}${wide ? ' wide' : ''}`}
      title={title}
      aria-label={title}
      aria-pressed={on}
      disabled={disabled}
      // Keep keyboard focus on the page, so Space and Delete still reach the shortcuts.
      onMouseDown={(e) => e.preventDefault()}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse' || disabled) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
        lifted.current = performance.now();
        onClick();
      }}
      onClick={() => {
        if (performance.now() - lifted.current < 1000) return;
        onClick();
      }}
    >
      {children}
    </button>
  );
}

export function CanvasToolbar({
  onFit,
  onZoom,
  flipNext,
  onFlipNext,
}: {
  onFit: () => void;
  onZoom: (factor: number) => void;
  /** Route mode: the next turn goes on the other side (the Tab key, made sticky). */
  flipNext: boolean;
  onFlipNext: () => void;
}) {
  const mode = useEditor((s) => s.mode);
  const tool = useEditor((s) => s.tool);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const snapOn = useEditor((s) => s.track.params.grid.snap);
  const hasFinish = useEditor((s) => !!s.track.finish);
  const del = useEditor(deleteTarget);
  const single = useEditor((s) => {
    const r = selectedTurns(s);
    return r !== null && r[0] === r[1];
  });
  const playing = usePlayback((s) => s.playing);
  const st = useEditor.getState;
  const setTool = (t: typeof tool) => st().setTool(tool === t ? 'select' : t);

  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={S.tb.label}>
      <div className="tb-group">
        <Btn title={S.tb.undo} disabled={!canUndo} onClick={() => st().undo()}>
          ↶
        </Btn>
        <Btn title={S.tb.redo} disabled={!canRedo} onClick={() => st().redo()}>
          ↷
        </Btn>
      </div>
      <div className="tb-group">
        <Btn title={S.tb.zoomOut} onClick={() => onZoom(1 / 1.4)}>
          −
        </Btn>
        <Btn title={S.tb.zoomIn} onClick={() => onZoom(1.4)}>
          +
        </Btn>
        <Btn title={S.tb.fit} onClick={onFit}>
          ⤢
        </Btn>
        {(mode === 'layout' || mode === 'route') && (
          <Btn title={S.tb.snap} on={snapOn} onClick={toggleSnap}>
            #
          </Btn>
        )}
      </div>
      {mode === 'layout' && (
        <div className="tb-group">
          {!hasFinish && (
            <Btn title={S.tb.placeFinish} on={tool === 'placeFinish'} onClick={() => setTool('placeFinish')}>
              ⚑
            </Btn>
          )}
          <Btn title={S.tb.delete} disabled={!del} onClick={deleteSelection}>
            ✕
          </Btn>
        </div>
      )}
      {mode === 'route' && (
        <div className="tb-group">
          <Btn title={S.tb.flipSide} on={flipNext} onClick={onFlipNext}>
            ⇆
          </Btn>
          <Btn title={S.tb.pivot} on={tool === 'pivot'} onClick={() => setTool('pivot')}>
            ◆
          </Btn>
          <Btn title={S.tb.pickTurn} on={tool === 'pickTurn'} onClick={() => setTool('pickTurn')}>
            ⌖
          </Btn>
          {single && (
            <>
              <Btn title={S.tb.centre} onClick={toggleTurnCentre}>
                ◎
              </Btn>
              <Btn title={S.tb.flipTurn} onClick={flipSelectedTurn}>
                ⇄
              </Btn>
            </>
          )}
          <Btn title={del === 'lastTurn' ? S.tb.deleteLast : S.tb.delete} disabled={!del} onClick={deleteSelection}>
            {del === 'lastTurn' ? '⌫' : '✕'}
          </Btn>
        </div>
      )}
      {mode === 'preview' && runTime.current > 0 && (
        <div className="tb-group">
          <Btn title={S.tb.play} wide on={playing} onClick={() => togglePlay(runTime.current)}>
            {playing ? `❚❚ ${S.pause}` : `▶ ${S.play}`}
          </Btn>
        </div>
      )}
    </div>
  );
}
