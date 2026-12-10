import { useCallback, useEffect, useRef, useState } from 'react';
import type { Vec } from '../geometry/vec';

export interface View {
  /** World point at the viewport centre. */
  cx: number;
  cy: number;
  /** Pixels per metre. */
  zoom: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 200;

const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));

export function fitView(b: Bounds, w: number, h: number, margin = 48): View {
  const bw = Math.max(1, b.maxX - b.minX);
  const bh = Math.max(1, b.maxY - b.minY);
  return {
    cx: (b.minX + b.maxX) / 2,
    cy: (b.minY + b.maxY) / 2,
    zoom: clampZoom(Math.min((w - 2 * margin) / bw, (h - 2 * margin) / bh)),
  };
}

/** A screen point relative to the viewport centre, in pixels (y down). */
export interface ScreenPt {
  x: number;
  y: number;
}

/**
 * Two-finger pinch: the view in which the world points first under fingers a0, b0 lie
 * under a1, b1 as nearly as a pan plus a zoom allows (the midpoint is exact, the scale
 * follows the change in finger spacing). Points are relative to the viewport centre.
 */
export function pinchView(start: View, a0: ScreenPt, b0: ScreenPt, a1: ScreenPt, b1: ScreenPt): View {
  const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y);
  const d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
  const zoom = clampZoom(d0 > 1 ? (start.zoom * d1) / d0 : start.zoom);
  const m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
  const m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
  const wx = start.cx + m0.x / start.zoom;
  const wy = start.cy - m0.y / start.zoom;
  return { zoom, cx: wx - m1.x / zoom, cy: wy + m1.y / zoom };
}

/** View state for an SVG viewport: size tracking, screen↔world mapping, zoom at a point, pan. */
export function useView() {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View>({ cx: 0, cy: 8, zoom: 20 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** Client (screen) coordinates → world metres. */
  const toWorld = useCallback(
    (clientX: number, clientY: number): Vec => {
      const r = ref.current?.getBoundingClientRect();
      const sx = clientX - (r?.left ?? 0) - size.w / 2;
      const sy = clientY - (r?.top ?? 0) - size.h / 2;
      return { x: view.cx + sx / view.zoom, y: view.cy - sy / view.zoom };
    },
    [view, size],
  );

  /** Zoom by `factor`, keeping the world point under the given client position fixed. */
  const zoomAt = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const r = ref.current?.getBoundingClientRect();
      const sx = clientX - (r?.left ?? 0) - size.w / 2;
      const sy = clientY - (r?.top ?? 0) - size.h / 2;
      setView((v) => {
        const zoom = clampZoom(v.zoom * factor);
        const wx = v.cx + sx / v.zoom;
        const wy = v.cy - sy / v.zoom;
        return { zoom, cx: wx - sx / zoom, cy: wy + sy / zoom };
      });
    },
    [size],
  );

  const fit = useCallback((b: Bounds) => setView(fitView(b, size.w, size.h)), [size]);

  /** Client coordinates → pixels from the viewport centre. */
  const toScreen = useCallback(
    (clientX: number, clientY: number): ScreenPt => {
      const r = ref.current?.getBoundingClientRect();
      return { x: clientX - (r?.left ?? 0) - size.w / 2, y: clientY - (r?.top ?? 0) - size.h / 2 };
    },
    [size],
  );

  return { ref, size, view, setView, toWorld, toScreen, zoomAt, fit };
}
