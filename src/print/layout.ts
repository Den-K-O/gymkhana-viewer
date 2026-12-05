/**
 * Page geometry for print (SPEC §7.3), in millimetres. Every panel of a course uses
 * the same world→paper transform: the same scale and the same crop (test P3).
 */
import { trackBounds } from '../editor/layers';
import type { Path } from '../geometry/types';
import type { Vec } from '../geometry/vec';
import type { PanelsPerPage, Paper, PrintSettings, Track } from '../model/types';
import type { Panel } from './paginate';

export const PAPER_MM: Record<Paper, [number, number]> = { a4: [297, 210], letter: [279.4, 215.9] };
export const MARGIN = 10;
export const HEADER = 12;
export const FOOTER = 9;
export const GAP = 6;

const GRID: Record<PanelsPerPage, [cols: number, rows: number]> = { 1: [1, 1], 2: [2, 1], 3: [3, 1], 4: [2, 2], 6: [3, 2] };

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** World → paper transform for a cell: uniform scale k (mm per metre), y flipped. */
export interface Fit {
  k: number;
  /** Paper position of world (minX, maxY). */
  ox: number;
  oy: number;
  b: Bounds;
}

export const toPaper = (f: Fit, p: Vec): Vec => ({ x: f.ox + (p.x - f.b.minX) * f.k, y: f.oy + (f.b.maxY - p.y) * f.k });

export interface PageSpec {
  w: number;
  h: number;
  /** Panel cells, in order. */
  cells: Box[];
}

export function pageSpec(s: PrintSettings): PageSpec {
  const [a, b] = PAPER_MM[s.paper ?? 'a4'];
  const landscape = s.landscape ?? true;
  const w = landscape ? a : b;
  const h = landscape ? b : a;
  const [cols, rows] = GRID[s.perPage ?? 3];
  const cw = (w - 2 * MARGIN - (cols - 1) * GAP) / cols;
  const ch = (h - 2 * MARGIN - HEADER - FOOTER - (rows - 1) * GAP) / rows;
  const cells: Box[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: MARGIN + c * (cw + GAP), y: MARGIN + HEADER + r * (ch + GAP), w: cw, h: ch });
  return { w, h, cells };
}

/** Crop shared by all panels: the layout, gates, the whole route (and pivots if shown). */
export function courseBounds(track: Track, path: Path): Bounds {
  const t = track.print?.showPivots ? track : { ...track, pivots: [] };
  return trackBounds(t, path);
}

/** Fit bounds into a box (same k for equal boxes). Room is left at the top for the panel number. */
export function fitBox(b: Bounds, box: Box, pad = 2): Fit {
  const k = Math.min((box.w - 2 * pad) / (b.maxX - b.minX), (box.h - 2 * pad) / (b.maxY - b.minY));
  const ox = box.x + (box.w - (b.maxX - b.minX) * k) / 2;
  const oy = box.y + (box.h - (b.maxY - b.minY) * k) / 2;
  return { k, ox, oy, b };
}

export type Page = { kind: 'setup' } | { kind: 'panels'; panels: { panel: Panel; index: number }[] };

export function pages(panels: Panel[], s: PrintSettings): Page[] {
  const per = s.perPage ?? 3;
  const out: Page[] = s.setupSheet ? [{ kind: 'setup' }] : [];
  for (let i = 0; i < panels.length; i += per) out.push({ kind: 'panels', panels: panels.slice(i, i + per).map((panel, q) => ({ panel, index: i + q })) });
  return out;
}

/** A round scale-bar length (metres) close to `target`. */
export const niceLength = (target: number) => [0.5, 1, 2, 5, 10, 20, 50, 100].reduce((best, n) => (Math.abs(n - target) < Math.abs(best - target) ? n : best), 1);
