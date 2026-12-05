/**
 * The editing canvas (SPEC §5.1–5.2, Layout mode).
 *
 * Pointer handling is a small state machine around geometric hit-testing:
 *  - press on a cone / gate → drag it (one undo step per drag); grid snap unless Alt
 *  - press on the selected gate's handle → rotate it (15° steps unless Alt)
 *  - press on empty space → pan if the pointer moves, otherwise a click:
 *    add a cone (or place the finish gate when that tool is active)
 *  - middle button or Space + drag → pan; wheel → zoom at the cursor
 */
import { useEffect, useRef, useState } from 'react';
import { useEditor } from '../app/store';
import { S } from '../app/strings';
import { gateFrame } from '../geometry/gate';
import type { Path } from '../geometry/types';
import { angleOf, sub, type Vec } from '../geometry/vec';
import { addCone, getGate, moveCone, placeFinish, snap, snapPoint, updateGate, type GateKey } from '../model/ops';
import { hitTest, type Hit } from './hitTest';
import { Cones, GateShape, Grid, Labels, PathShape, RotateHandle, ScaleBar, trackBounds } from './layers';
import { useView, type View } from './useView';

type Drag =
  | { kind: 'cone'; id: string; offset: Vec }
  | { kind: 'gate'; key: GateKey; offset: Vec }
  | { kind: 'rotate'; key: GateKey }
  | { kind: 'pan'; startX: number; startY: number; view: View }
  | { kind: 'pending'; startX: number; startY: number; view: View; world: Vec };

const CLICK_SLOP_PX = 4;
const PICK_PX = 8;
const ROTATE_STEP = Math.PI / 12;

export function EditorCanvas({ path, showPath }: { path: Path; showPath: boolean }) {
  const track = useEditor((s) => s.track);
  const selection = useEditor((s) => s.selection);
  const mode = useEditor((s) => s.mode);
  const tool = useEditor((s) => s.tool);
  const loadSeq = useEditor((s) => s.loadSeq);
  const { ref, size, view, setView, toWorld, zoomAt, fit } = useView();

  const drag = useRef<Drag | null>(null);
  const space = useRef(false);
  const [hover, setHover] = useState<Hit>(null);
  const [cursor, setCursor] = useState<Vec | null>(null);

  const px = 1 / view.zoom;
  const selectedGate = selection?.kind === 'gate' ? selection.key : undefined;
  const editing = mode === 'layout';

  // Fit when a track is loaded or the canvas first gets its size.
  useEffect(() => {
    fit(trackBounds(useEditor.getState().track));
  }, [loadSeq, size.w, size.h, fit]);

  // Space held → pan mode; F → fit.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      if (e.code === 'Space') {
        space.current = true;
        e.preventDefault();
      }
      if (e.key === 'f' && !e.ctrlKey && !e.metaKey) fit(trackBounds(useEditor.getState().track));
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') space.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [fit]);

  // Non-passive wheel listener so the page never scrolls while zooming.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref, zoomAt]);

  const snapOn = (e: { altKey: boolean }) => track.params.grid.snap && !e.altKey;
  const snapped = (p: Vec, e: { altKey: boolean }) => snapPoint(p.x, p.y, track.params.grid.step, snapOn(e));

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    ref.current?.setPointerCapture(e.pointerId);
    const st = useEditor.getState();
    const p = toWorld(e.clientX, e.clientY);
    if (e.button === 1 || space.current || (e.button === 0 && !editing)) {
      drag.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, view };
      return;
    }
    if (e.button !== 0) return;
    const hit = st.tool === 'select' ? hitTest(st.track, p, PICK_PX * px, selectedGate) : null;
    if (hit?.kind === 'cone') {
      const c = st.track.cones.find((k) => k.id === hit.id)!;
      st.select({ kind: 'cone', id: hit.id });
      st.beginGesture();
      drag.current = { kind: 'cone', id: hit.id, offset: sub(c, p) };
    } else if (hit?.kind === 'gateRotate') {
      st.beginGesture();
      drag.current = { kind: 'rotate', key: hit.key };
    } else if (hit?.kind === 'gate') {
      const g = getGate(st.track, hit.key)!;
      st.select({ kind: 'gate', key: hit.key });
      st.beginGesture();
      drag.current = { kind: 'gate', key: hit.key, offset: sub(g, p) };
    } else {
      drag.current = { kind: 'pending', startX: e.clientX, startY: e.clientY, view, world: p };
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    setCursor(p);
    const d = drag.current;
    const st = useEditor.getState();
    if (!d) {
      setHover(editing && st.tool === 'select' ? hitTest(st.track, p, PICK_PX * px, selectedGate) : null);
      return;
    }
    switch (d.kind) {
      case 'cone': {
        const q = snapped({ x: p.x + d.offset.x, y: p.y + d.offset.y }, e);
        st.preview((t) => moveCone(t, d.id, q.x, q.y));
        break;
      }
      case 'gate': {
        const q = snapped({ x: p.x + d.offset.x, y: p.y + d.offset.y }, e);
        st.preview((t) => updateGate(t, d.key, { x: q.x, y: q.y }));
        break;
      }
      case 'rotate': {
        const g = getGate(st.track, d.key)!;
        let a = angleOf(sub(p, gateFrame(g).origin));
        if (!e.altKey) a = snap(a, ROTATE_STEP);
        st.preview((t) => updateGate(t, d.key, { rotation: a }));
        break;
      }
      case 'pending':
        if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > CLICK_SLOP_PX) drag.current = { ...d, kind: 'pan' };
        break;
      case 'pan':
        setView({ ...d.view, cx: d.view.cx - (e.clientX - d.startX) / d.view.zoom, cy: d.view.cy + (e.clientY - d.startY) / d.view.zoom });
        break;
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    const st = useEditor.getState();
    if (!d) return;
    if (d.kind === 'cone' || d.kind === 'gate' || d.kind === 'rotate') st.endGesture();
    if (d.kind !== 'pending') return;
    // A click on empty space.
    const q = snapped(d.world, e);
    if (st.tool === 'placeFinish') {
      st.apply((t) => placeFinish(t, q.x, q.y));
      st.select({ kind: 'gate', key: 'finish' });
      st.setTool('select');
    } else {
      let id = '';
      st.apply((t) => {
        const r = addCone(t, q.x, q.y);
        id = r.id;
        return r.track;
      });
      st.select({ kind: 'cone', id });
    }
  };

  const vbW = size.w / view.zoom;
  const vbH = size.h / view.zoom;
  const viewBox = `${view.cx - vbW / 2} ${-view.cy - vbH / 2} ${vbW} ${vbH}`;
  const cursorStyle =
    drag.current?.kind === 'pan' ? 'grabbing' : tool === 'placeFinish' ? 'crosshair' : hover ? (hover.kind === 'gateRotate' ? 'alias' : 'move') : editing ? 'crosshair' : 'grab';
  const hint = !editing ? S.hintView : tool === 'placeFinish' ? S.hintPlaceFinish : S.hintLayout;

  return (
    <div className="canvas-wrap">
      <svg
        ref={ref}
        className="viewport"
        viewBox={viewBox}
        style={{ cursor: cursorStyle }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => setCursor(null)}
        onDoubleClick={(e) => {
          if (!hitTest(track, toWorld(e.clientX, e.clientY), PICK_PX * px)) fit(trackBounds(track));
        }}
      >
        <g transform="scale(1,-1)">
          <Grid view={view} w={size.w} h={size.h} />
          <GateShape gate={track.start} gateKey="start" selected={selectedGate === 'start'} hovered={hover?.kind === 'gate' && hover.key === 'start'} />
          {track.finish && (
            <GateShape gate={track.finish} gateKey="finish" selected={selectedGate === 'finish'} hovered={hover?.kind === 'gate' && hover.key === 'finish'} />
          )}
          {showPath && <PathShape path={path} />}
          <Cones
            track={track}
            px={px}
            selectedId={selection?.kind === 'cone' ? selection.id : undefined}
            hoverId={hover?.kind === 'cone' ? hover.id : undefined}
          />
          {editing && selectedGate && getGate(track, selectedGate) && <RotateHandle gate={getGate(track, selectedGate)!} px={px} />}
        </g>
        <Labels track={track} px={px} />
        <ScaleBar view={view} w={size.w} h={size.h} />
      </svg>
      <div className="statusbar">
        <span>{cursor ? `x ${cursor.x.toFixed(2)}  y ${cursor.y.toFixed(2)} m` : ' '}</span>
        <span>{`${view.zoom.toFixed(1)} px/m`}</span>
        <span>{track.params.grid.snap ? `${S.snap} ${track.params.grid.step} m` : S.snapOff}</span>
        <span className="hint">{hint}</span>
      </div>
    </div>
  );
}
