/**
 * The editing canvas (SPEC §5.1–5.2).
 *
 * Pointer handling is a small state machine around geometric hit-testing.
 * Layout mode:
 *  - press on a cone / gate → drag it (one undo step per drag); grid snap unless Alt
 *  - press on the selected gate's handle → rotate it (15° steps unless Alt)
 *  - press on empty space → pan if the pointer moves, otherwise a click:
 *    add a cone (or place the finish gate when that tool is active)
 * Route mode:
 *  - hover → live candidate turn around the nearest cone or pivot (side rule, Tab flips)
 *  - click → commit it; Alt+click (or the Pivot tool) → free pivot at the cursor
 *  - Ctrl+click an arc → select that turn; drag a pivot to move it; drag the selected
 *    graze turn's centre handle to pin it, double-click it to return to auto
 * Both: middle button or Space + drag → pan; wheel → zoom at the cursor.
 * Touch: two fingers pinch-zoom and pan (cancelling whatever the first finger started);
 * hit targets are larger. In Route mode one finger aims instead of hovering: touch shows
 * the candidate turn, sliding moves it, lifting adds it (lifting off the canvas cancels).
 * The on-screen toolbar (CanvasToolbar) stands in for the keyboard.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useEditor } from '../app/store';
import { COARSE_QUERY, useMedia } from '../app/ui';
import { CanvasToolbar } from './CanvasToolbar';
import { issueText } from '../app/issueText';
import { S } from '../app/strings';
import { gateFrame } from '../geometry/gate';
import { buildPath } from '../geometry/route';
import type { Path } from '../geometry/types';
import { angleOf, dist, sub, type Vec } from '../geometry/vec';
import { addCone, getGate, moveCone, placeFinish, snap, snapPoint, updateGate, type GateKey } from '../model/ops';
import { movePivot, turnLabel, updateTurn } from '../model/routeOps';
import { hitPivot, hitTest, hitTurnArc, type Hit } from './hitTest';
import {
  Arrows,
  CentreHandle,
  handlePoint,
  Cones,
  GateShape,
  Ghost,
  Grid,
  IssueMarkers,
  Labels,
  PathShape,
  Pivots,
  RotateHandle,
  ScaleBar,
  TurnHighlight,
  fadeBySeg,
  trackBounds,
} from './layers';
import { ghostSegs, newErrors, routeCandidate, type Candidate } from './routeHover';
import { pinchView, useView, type ScreenPt, type View } from './useView';
import { BikeDefs } from '../preview/Bike';

type Drag =
  | { kind: 'cone'; id: string; offset: Vec }
  | { kind: 'gate'; key: GateKey; offset: Vec }
  | { kind: 'rotate'; key: GateKey }
  | { kind: 'pivot'; id: string; offset: Vec }
  | { kind: 'handle'; index: number; anchor: Vec }
  | { kind: 'pan'; startX: number; startY: number; view: View }
  /** Two fingers: a0, b0 where they went down (screen, from the centre); `last` the latest view. */
  | { kind: 'pinch'; ids: [number, number]; a0: ScreenPt; b0: ScreenPt; view: View; last: View }
  /** Route mode, one finger: the candidate follows it and is added when it lifts. */
  | { kind: 'aim' }
  | { kind: 'pending'; startX: number; startY: number; view: View; world: Vec; pivotId?: string };

const CLICK_SLOP_PX = 4;
const PICK_PX = 8;
/** Touch hit targets are this much larger than mouse ones. */
const TOUCH_PICK = 2.5;
const ROTATE_STEP = Math.PI / 12;
/** Route mode: how far from a cone the cursor may be for it to be the candidate, metres. */
const REACH_M = 3;
/** A lap needs the cursor this close to the cone just turned round (or 16 px). */
const LAP_REACH_M = 0.8;
/** A second click this soon after adding a turn never adds a lap (double-clicks). */
const DOUBLE_CLICK_MS = 500;

const candKey = (c: Candidate | null) => (c ? `${JSON.stringify(c.at)}|${c.dir}|${c.index}|${c.anchor.x},${c.anchor.y}|${c.lap}` : '');
/**
 * What a Tab flip sticks to: the cone or pivot under the cursor. A new pivot follows the
 * cursor, so its flip holds while it is being positioned (until the click).
 */
const anchorKey = (c: Candidate | null) => (c ? (c.newPivot ? 'new-pivot' : JSON.stringify(c.at)) : '');

export interface CanvasApi {
  /** Centre the view on a world point (camera follow). */
  centreOn: (p: Vec) => void;
}

export function EditorCanvas({
  path,
  underlay,
  showPath,
  overlay,
}: {
  path: Path;
  /** A second line drawn faintly under the path (the fluid line while editing the route). */
  underlay?: Path;
  showPath: boolean;
  overlay?: (api: CanvasApi) => ReactNode;
}) {
  const track = useEditor((s) => s.track);
  const selection = useEditor((s) => s.selection);
  const mode = useEditor((s) => s.mode);
  const tool = useEditor((s) => s.tool);
  const loadSeq = useEditor((s) => s.loadSeq);
  const insertAt = useEditor((s) => s.insertAt);
  const { ref, size, view, setView, toWorld, toScreen, zoomAt, fit } = useView();
  const coarse = useMedia(COARSE_QUERY);

  const drag = useRef<Drag | null>(null);
  const space = useRef(false);
  const last = useRef<{ p: Vec; alt: boolean } | null>(null);
  const lastRouteClick = useRef(0);
  const flip = useRef<{ key: string; on: boolean }>({ key: '', on: false });
  const [hover, setHover] = useState<Hit>(null);
  const [hoverPivot, setHoverPivot] = useState<string | null>(null);
  const [cursor, setCursor] = useState<Vec | null>(null);
  const [cand, setCand] = useState<Candidate | null>(null);
  /** Pointers currently down, by id (client coordinates), for pinch. */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  /** The pointer that owns the current one-pointer drag. */
  const activeId = useRef<number | null>(null);
  /** Sticky side flip for the next turn (toolbar button); Tab's flip is per anchor. */
  const [flipNext, setFlipNextState] = useState(false);
  const flipNextRef = useRef(false);
  const setFlipNext = (on: boolean) => {
    flipNextRef.current = on;
    setFlipNextState(on);
  };

  const centreOn = useCallback((p: Vec) => setView((v) => (v.cx === p.x && v.cy === p.y ? v : { ...v, cx: p.x, cy: p.y })), [setView]);
  const px = 1 / view.zoom;
  const selectedGate = selection?.kind === 'gate' ? selection.key : undefined;
  const layout = mode === 'layout';
  const route = mode === 'route';

  // Fit when a track is loaded or the canvas first gets its size.
  useEffect(() => {
    fit(trackBounds(useEditor.getState().track));
  }, [loadSeq, size.w, size.h, fit]);

  // --- Route candidate -------------------------------------------------------------
  const computeCand = (p: Vec, alt: boolean): Candidate | null => {
    const st = useEditor.getState();
    if (st.mode !== 'route') return null;
    const { step, snap: snapOnGrid } = st.track.params.grid;
    const opts = {
      insertAt: st.insertAt,
      pivot: alt || st.tool === 'pivot',
      reach: Math.max(REACH_M, 40 / view.zoom),
      lapReach: Math.max(LAP_REACH_M, 16 / view.zoom),
      noLap: performance.now() - lastRouteClick.current < DOUBLE_CLICK_MS,
      snap: (q: Vec) => snapPoint(q.x, q.y, step, snapOnGrid),
    };
    const plain = routeCandidate(st.track, p, { ...opts, flip: false });
    if (!plain) return null;
    const k = anchorKey(plain);
    if (flip.current.key !== k) flip.current = { key: k, on: false };
    return flip.current.on !== flipNextRef.current ? routeCandidate(st.track, p, { ...opts, flip: true }) : plain;
  };
  const refreshCand = () => {
    const l = last.current;
    const next = l && !drag.current ? computeCand(l.p, l.alt) : null;
    setCand((cur) => (candKey(cur) === candKey(next) ? cur : next));
  };
  // Recompute when the track, mode, tool or insertion point changes under a still cursor.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(refreshCand, [track, mode, tool, insertAt]);

  const candPath = useMemo(() => (cand ? buildPath(cand.track) : null), [cand]);
  const ghost = useMemo(() => {
    if (!cand || !candPath) return null;
    const errs = newErrors(path, candPath);
    return { ...ghostSegs(candPath, cand.index), errs };
  }, [cand, candPath, path]);

  // --- Keys: Space pans, F fits, Tab flips the candidate, Alt previews a pivot ----------
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e) || useEditor.getState().helpOpen) return;
      if (e.code === 'Space') {
        space.current = true;
        e.preventDefault();
      }
      if (e.key === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) fit(trackBounds(useEditor.getState().track, path));
      if (useEditor.getState().mode !== 'route') return;
      if (e.key === 'Tab') {
        e.preventDefault();
        flip.current = { key: flip.current.key, on: !flip.current.on };
        refreshCand();
      } else if (e.key === 'Alt') {
        e.preventDefault();
        if (last.current) last.current = { ...last.current, alt: true };
        refreshCand();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') space.current = false;
      if (e.key === 'Alt' && last.current) {
        last.current = { ...last.current, alt: false };
        refreshCand();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  });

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

  // The selected single turn and its graze centre handle.
  const selTurn = selection?.kind === 'turn' ? selection : null;
  const handleTurn =
    route && selTurn && (selTurn.end ?? selTurn.index) === selTurn.index
      ? path.turns.find((t) => t.src === selTurn.index && t.mode === 'graze')
      : undefined;
  const handlePinned = !!(selTurn && track.route.turns[selTurn.index]?.offsetAngle !== undefined);
  const handleAt = handleTurn && handlePoint(handleTurn, track.params.turnRadius, track.params.coneClearance);

  /** Undo a drag in progress (a second finger landed, or the browser took the pointer). */
  const cancelDrag = () => {
    const st = useEditor.getState();
    const base = st.gestureBase;
    if (base) {
      st.preview(() => base);
      st.endGesture();
    }
    drag.current = null;
    activeId.current = null;
    setCand(null);
  };

  /** Add a route candidate (a click, or a finger lifted while aiming). */
  const commitCand = (c: Candidate | null) => {
    const st = useEditor.getState();
    if (!c) {
      st.select(null);
      return;
    }
    st.apply(() => c.track);
    lastRouteClick.current = performance.now();
    if (st.insertAt !== null && !c.lap) st.setInsertAt(st.insertAt + 1);
    if (st.tool === 'pivot') st.setTool('select');
    flip.current = { key: '', on: false };
    setFlipNext(false);
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    ref.current?.setPointerCapture(e.pointerId);
    // A primary pointer starts a new gesture: forget any pointer whose release was missed.
    if (e.isPrimary) pointers.current.clear();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // A second finger: pinch-zoom and pan, dropping what the first one started.
      cancelDrag();
      const [[ia, a], [ib, b]] = [...pointers.current] as [[number, ScreenPt], [number, ScreenPt]];
      drag.current = { kind: 'pinch', ids: [ia, ib], a0: toScreen(a.x, a.y), b0: toScreen(b.x, b.y), view, last: view };
      return;
    }
    if (pointers.current.size > 2) return;
    activeId.current = e.pointerId;
    const isTouch = e.pointerType === 'touch';
    const st = useEditor.getState();
    const p = toWorld(e.clientX, e.clientY);
    if (e.button === 1 || space.current || (e.button === 0 && !layout && !route)) {
      drag.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, view };
      return;
    }
    if (e.button !== 0) return;
    const tol = PICK_PX * px * (isTouch ? TOUCH_PICK : 1);

    if (route) {
      if (handleTurn && handleAt && dist(handleAt, p) <= tol * 1.5) {
        st.beginGesture();
        drag.current = { kind: 'handle', index: handleTurn.src, anchor: handleTurn.anchor };
        return;
      }
      if (e.ctrlKey || e.metaKey || st.tool === 'pickTurn') {
        const i = hitTurnArc(path, p, tol);
        st.select(i === null ? null : { kind: 'turn', index: i });
        if (i !== null && st.tool === 'pickTurn') st.setTool('select');
        return;
      }
      const pivotId = !e.altKey && st.tool !== 'pivot' ? hitPivot(st.track, p, tol) : null;
      if (isTouch && !pivotId) {
        drag.current = { kind: 'aim' };
        last.current = { p, alt: false };
        setCand(computeCand(p, false));
        return;
      }
      drag.current = { kind: 'pending', startX: e.clientX, startY: e.clientY, view, world: p, pivotId: pivotId ?? undefined };
      setCand(null);
      return;
    }

    const hit = st.tool === 'select' ? hitTest(st.track, p, tol, selectedGate) : null;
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
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current;
    if (d?.kind === 'pinch') {
      const a = pointers.current.get(d.ids[0]);
      const b = pointers.current.get(d.ids[1]);
      if (a && b) {
        d.last = pinchView(d.view, d.a0, d.b0, toScreen(a.x, a.y), toScreen(b.x, b.y));
        setView(d.last);
      }
      return;
    }
    if (d && activeId.current !== null && e.pointerId !== activeId.current) return;
    const p = toWorld(e.clientX, e.clientY);
    setCursor(p);
    last.current = { p, alt: e.altKey };
    const st = useEditor.getState();
    if (!d) {
      const tol = PICK_PX * px * (e.pointerType === 'touch' ? TOUCH_PICK : 1);
      setHover(layout && st.tool === 'select' ? hitTest(st.track, p, tol, selectedGate) : null);
      setHoverPivot(route && !e.altKey && st.tool !== 'pivot' ? hitPivot(st.track, p, tol) : null);
      if (route) refreshCand();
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
      case 'pivot': {
        const q = snapped({ x: p.x + d.offset.x, y: p.y + d.offset.y }, e);
        st.preview((t) => movePivot(t, d.id, q.x, q.y));
        break;
      }
      case 'handle': {
        if (dist(p, d.anchor) > 1e-6) st.preview((t) => updateTurn(t, d.index, { offsetAngle: angleOf(sub(p, d.anchor)) }));
        break;
      }
      case 'pending':
        if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > CLICK_SLOP_PX) {
          if (d.pivotId) {
            const q = st.track.pivots.find((k) => k.id === d.pivotId)!;
            st.beginGesture();
            drag.current = { kind: 'pivot', id: d.pivotId, offset: sub(q, d.world) };
          } else drag.current = { ...d, kind: 'pan' };
        }
        break;
      case 'pan':
        setView({ ...d.view, cx: d.view.cx - (e.clientX - d.startX) / d.view.zoom, cy: d.view.cy + (e.clientY - d.startY) / d.view.zoom });
        break;
      case 'aim': {
        const c = computeCand(p, false);
        setCand((cur) => (candKey(cur) === candKey(c) ? cur : c));
        break;
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (d?.kind === 'pinch') {
      // One finger left: carry on panning with it, from the view the pinch reached.
      const rest = [...pointers.current];
      if (rest.length === 1) {
        const [id, q] = rest[0]!;
        activeId.current = id;
        drag.current = { kind: 'pan', startX: q.x, startY: q.y, view: d.last };
      } else if (rest.length === 0) drag.current = null;
      return;
    }
    if (activeId.current !== null && e.pointerId !== activeId.current) return;
    activeId.current = null;
    drag.current = null;
    const st = useEditor.getState();
    if (!d) return;
    if (d.kind === 'aim') {
      // Lifted over the canvas: add the turn. Over the toolbar, the panel or off-screen: cancel.
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && ref.current?.contains(el)) commitCand(computeCand(toWorld(e.clientX, e.clientY), false));
      last.current = null;
      setCand(null);
      return;
    }
    if (d.kind === 'cone' || d.kind === 'gate' || d.kind === 'rotate' || d.kind === 'pivot' || d.kind === 'handle') st.endGesture();
    if (d.kind !== 'pending') {
      if (route) refreshCand();
      return;
    }
    // A click on empty space (or on a pivot, without dragging it).
    if (route) {
      commitCand(computeCand(toWorld(e.clientX, e.clientY), e.altKey));
      return;
    }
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

  const onDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    if (route) {
      if (handleTurn && handleAt && dist(handleAt, p) <= PICK_PX * px * 1.5)
        useEditor.getState().apply((t) => updateTurn(t, handleTurn.src, { offsetAngle: undefined }));
      return;
    }
    if (!hitTest(track, p, PICK_PX * px)) fit(trackBounds(track, path));
  };

  const vbW = size.w / view.zoom;
  const vbH = size.h / view.zoom;
  const viewBox = `${view.cx - vbW / 2} ${-view.cy - vbH / 2} ${vbW} ${vbH}`;
  const cursorStyle =
    drag.current?.kind === 'pan' || drag.current?.kind === 'pinch'
      ? 'grabbing'
      : tool === 'placeFinish' || tool === 'pivot'
        ? 'crosshair'
        : tool === 'pickTurn'
          ? 'pointer'
        : route
          ? hoverPivot
            ? 'move'
            : cand
              ? 'pointer'
              : 'default'
          : hover
            ? hover.kind === 'gateRotate'
              ? 'alias'
              : 'move'
            : layout
              ? 'crosshair'
              : 'grab';

  let hint: string = coarse ? S.hintViewTouch : S.hintView;
  if (layout) hint = tool === 'placeFinish' ? S.hintPlaceFinish : coarse ? S.hintLayoutTouch : S.hintLayout;
  else if (route) {
    const where = insertAt !== null ? `${S.insertingBefore(insertAt + 1)} · ` : '';
    const label = cand && turnLabel(cand.track, cand.track.route.turns[cand.index]!, S.dirShort);
    if (cand && ghost?.errs.length) hint = `⚠ ${issueText(ghost.errs[0]!)}`;
    else if (cand && drag.current?.kind === 'aim') hint = `${where}${S.releaseToAdd(label!, cand.lap)}`;
    else if (cand) hint = `${where}${S.clickToAdd(label!, cand.lap)} · ${S.hintRouteKeys}`;
    else if (tool === 'pickTurn') hint = S.hintPickTurn;
    else hint = `${where}${coarse ? S.hintRouteTouch : S.hintRoute}`;
  }

  const zoomBy = (factor: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (r) zoomAt(r.left + r.width / 2, r.top + r.height / 2, factor);
  };

  // While previewing an appended turn, the current "finish from here" line is replaced by the ghost's.
  const committed = route && cand && insertAt === null && path.segs.at(-1)?.kind === 'line' ? { ...path, segs: path.segs.slice(0, -1) } : path;
  // Route mode: fade the route away from where turns are being added (the end, or the
  // insertion point), so the recent turns stand out.
  const fade = useMemo(() => {
    if (!route || committed.turns.length < 3) return undefined;
    const focusSrc = (insertAt ?? track.route.turns.length) - 1;
    let focus = 0;
    committed.turns.forEach((t, k) => {
      if (t.src <= focusSrc) focus = k;
    });
    return fadeBySeg(committed, focus);
  }, [route, committed, insertAt, track.route.turns.length]);
  const selPivots = useMemo(() => {
    if (!selTurn) return undefined;
    const ids = new Set<string>();
    for (let i = selTurn.index; i <= (selTurn.end ?? selTurn.index); i++) {
      const t = track.route.turns[i];
      if (t && 'pivot' in t.at) ids.add(t.at.pivot);
    }
    return ids;
  }, [selTurn, track]);

  return (
    <div className={`canvas-wrap mode-${mode}`}>
      <svg
        ref={ref}
        className="viewport"
        viewBox={viewBox}
        style={{ cursor: cursorStyle }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          if (drag.current?.kind === 'pinch' || e.pointerId === activeId.current) cancelDrag();
        }}
        onPointerLeave={() => {
          setCursor(null);
          last.current = null;
          if (!drag.current) setCand(null);
        }}
        onDoubleClick={onDoubleClick}
      >
        <BikeDefs />
        <g transform="scale(1,-1)">
          <Grid view={view} w={size.w} h={size.h} />
          <GateShape gate={track.start} gateKey="start" selected={selectedGate === 'start'} hovered={hover?.kind === 'gate' && hover.key === 'start'} />
          {track.finish && (
            <GateShape gate={track.finish} gateKey="finish" selected={selectedGate === 'finish'} hovered={hover?.kind === 'gate' && hover.key === 'finish'} />
          )}
          {showPath && underlay && (
            <g className="underlay">
              <PathShape path={underlay} />
            </g>
          )}
          {showPath && (
            <g className={cand ? 'committed dim' : 'committed'}>
              <PathShape path={committed} opacity={fade} />
              <Arrows path={committed} px={px} opacity={fade} />
            </g>
          )}
          {overlay?.({ centreOn })}
          {route && selTurn && <TurnHighlight path={path} srcFrom={selTurn.index} srcTo={selTurn.end ?? selTurn.index} />}
          {route && cand && candPath && ghost && (
            <Ghost path={candPath} main={ghost.main} out={ghost.out} invalid={ghost.errs.length > 0} anchor={cand.anchor} newPivot={cand.newPivot} px={px} />
          )}
          {showPath && <IssueMarkers track={track} path={path} px={px} />}
          <Cones
            track={track}
            px={px}
            selectedId={selection?.kind === 'cone' ? selection.id : undefined}
            hoverId={hover?.kind === 'cone' ? hover.id : undefined}
          />
          <Pivots track={track} px={px} selectedIds={selPivots} />
          {layout && selectedGate && getGate(track, selectedGate) && <RotateHandle gate={getGate(track, selectedGate)!} px={px} />}
          {handleTurn && handleAt && <CentreHandle turn={handleTurn} px={px} pinned={handlePinned} at={handleAt} />}
        </g>
        <Labels track={track} px={px} />
        <ScaleBar view={view} w={size.w} h={size.h} />
      </svg>
      <CanvasToolbar
        onFit={() => fit(trackBounds(track, path))}
        onZoom={zoomBy}
        flipNext={flipNext}
        onFlipNext={() => {
          setFlipNext(!flipNextRef.current);
          refreshCand();
        }}
      />
      <div className="statusbar">
        <span className="sb-coords">{cursor ? `x ${cursor.x.toFixed(2)}  y ${cursor.y.toFixed(2)} ${S.u.m}` : ' '}</span>
        <span className="sb-zoom">{`${view.zoom.toFixed(1)} ${S.u.pxm}`}</span>
        <span>{track.params.grid.snap ? `${S.snap} ${track.params.grid.step} ${S.u.m}` : S.snapOff}</span>
        <span className={ghost?.errs.length ? 'hint warn' : 'hint'}>{hint}</span>
      </div>
    </div>
  );
}
