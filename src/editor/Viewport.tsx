import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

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

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 200;

export function fitView(b: Bounds, w: number, h: number, margin = 40): View {
  const bw = Math.max(1, b.maxX - b.minX);
  const bh = Math.max(1, b.maxY - b.minY);
  const zoom = Math.min((w - 2 * margin) / bw, (h - 2 * margin) / bh);
  return { cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2, zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)) };
}

interface Props {
  bounds: Bounds;
  /** Change this value to re-fit the view (e.g. when a different track loads). */
  fitKey: string;
  /** Children are drawn in world coordinates (metres, +y up). */
  children: ReactNode;
  /** Drawn unflipped, for text: place at (x, −y); `px` is one screen pixel in world units. */
  overlay?: (px: number) => ReactNode;
}

/** Pan/zoom SVG viewport. Wheel zooms at the cursor; drag pans. */
export function Viewport({ bounds, fitKey, children, overlay }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View>({ cx: 0, cy: 8, zoom: 20 });
  const drag = useRef<{ x: number; y: number; view: View } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setView(fitView(bounds, size.w, size.h));
    // Re-fit only when the track changes or the viewport is resized, not on every bounds tweak.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, size.w, size.h]);

  const onWheel = useCallback(
    (e: React.WheelEvent<SVGSVGElement>) => {
      const rect = ref.current!.getBoundingClientRect();
      const sx = e.clientX - rect.left - size.w / 2;
      const sy = e.clientY - rect.top - size.h / 2;
      setView((v) => {
        const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.zoom * Math.exp(-e.deltaY * 0.0015)));
        // Keep the world point under the cursor fixed.
        const wx = v.cx + sx / v.zoom;
        const wy = v.cy - sy / v.zoom;
        return { zoom, cx: wx - sx / zoom, cy: wy + sy / zoom };
      });
    },
    [size],
  );

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, view };
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    setView({ ...d.view, cx: d.view.cx - (e.clientX - d.x) / d.view.zoom, cy: d.view.cy + (e.clientY - d.y) / d.view.zoom });
  };
  const onPointerUp = () => (drag.current = null);

  const vbW = size.w / view.zoom;
  const vbH = size.h / view.zoom;
  // viewBox in flipped space: screen y = −world y.
  const viewBox = `${view.cx - vbW / 2} ${-view.cy - vbH / 2} ${vbW} ${vbH}`;

  return (
    <svg
      ref={ref}
      className="viewport"
      viewBox={viewBox}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDoubleClick={() => setView(fitView(bounds, size.w, size.h))}
    >
      <g transform="scale(1,-1)">{children}</g>
      {overlay?.(1 / view.zoom)}
      <ScaleBar view={view} w={size.w} h={size.h} />
    </svg>
  );
}

function ScaleBar({ view, w, h }: { view: View; w: number; h: number }) {
  const target = 120 / view.zoom;
  const nice = [0.5, 1, 2, 5, 10, 20, 50].find((n) => n >= target * 0.5) ?? 50;
  const px = 1 / view.zoom;
  const x0 = view.cx - w / 2 / view.zoom + 16 * px;
  const y0 = -view.cy + h / 2 / view.zoom - 16 * px;
  return (
    <g className="scalebar">
      <line x1={x0} y1={y0} x2={x0 + nice} y2={y0} strokeWidth={2 * px} />
      <line x1={x0} y1={y0 - 4 * px} x2={x0} y2={y0 + 4 * px} strokeWidth={2 * px} />
      <line x1={x0 + nice} y1={y0 - 4 * px} x2={x0 + nice} y2={y0 + 4 * px} strokeWidth={2 * px} />
      <text x={x0 + nice / 2} y={y0 - 6 * px} fontSize={12 * px} textAnchor="middle">
        {nice} m
      </text>
    </g>
  );
}
