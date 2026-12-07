/**
 * Print pages as SVG in paper millimetres (SPEC §7.2–7.4). Everything uses inline
 * attributes, not CSS classes, so the same markup prints, exports as SVG, and rasterises
 * to PNG on its own.
 */
import type { ReactNode } from 'react';
import { S } from '../app/strings';
import { gateCones, gateToWorld } from '../geometry/gate';
import { sampleAt, segOffsets } from '../geometry/sample';
import { slicePath } from '../geometry/slice';
import type { Path, Seg } from '../geometry/types';
import { segsToD } from '../editor/svgPath';
import type { Gate, Track } from '../model/types';
import { FOOTER, HEADER, MARGIN, fitBox, niceLength, toPaper, type Bounds, type Box, type Fit, type Page, type PageSpec } from './layout';
import type { BreakPoint, Panel } from './paginate';

export const ROUTE_COLOURS = ['#e8590c', '#1c7ed6', '#c92a2a'];
/** Line styles for B&W mode, as dash arrays in mm. */
const BW_DASH = ['', '3 1.5', '0.6 1.2'];
const CONE = '#d6336c';
const GATE = '#495057';
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const ROUTE_W = 0.8;
const CASING_W = 2.2;
const CONE_R = 0.16;

export interface SheetContext {
  track: Track;
  path: Path;
  panels: Panel[];
  cands: BreakPoint[];
  bounds: Bounds;
  spec: PageSpec;
  /** Header line items, e.g. "R 2.0 m". */
  meta: string[];
  date: string;
  /** Screen only: break markers that toggle manual breaks. */
  onToggleBreak?: (c: BreakPoint) => void;
}

/** The world-space group for a cell: draw in metres, y up. */
function World({ fit, children }: { fit: Fit; children: ReactNode }) {
  return <g transform={`translate(${fit.ox} ${fit.oy}) scale(${fit.k} ${-fit.k}) translate(${-fit.b.minX} ${-fit.b.maxY})`}>{children}</g>;
}

function GateArt({ gate, fit, label }: { gate: Gate; fit: Fit; label: string }) {
  const w = gate.width / 2;
  const d = gate.depth;
  const pts = gate.type === 'line2' ? [gateToWorld(gate, -w, 0), gateToWorld(gate, w, 0)] : [gateToWorld(gate, -w, 0), gateToWorld(gate, w, 0), gateToWorld(gate, w, -d), gateToWorld(gate, -w, -d)];
  const div = gate.type === 'box6-lanes' ? [gateToWorld(gate, 0, 0), gateToWorld(gate, 0, -d)] : null;
  const sw = 0.3 / fit.k;
  const mid = gateToWorld(gate, 0, gate.type === 'line2' ? -0.6 : -d / 2);
  const m = toPaper(fit, mid);
  return (
    <>
      <World fit={fit}>
        {gate.type === 'line2' ? (
          <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={GATE} strokeWidth={sw} />
        ) : (
          <polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={GATE} strokeWidth={sw} />
        )}
        {div && <line x1={div[0]!.x} y1={div[0]!.y} x2={div[1]!.x} y2={div[1]!.y} stroke={GATE} strokeWidth={sw} />}
        {gateCones(gate).map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={Math.max(CONE_R, 0.5 / fit.k)} fill={GATE} />
        ))}
      </World>
      <text x={m.x} y={m.y + 1} fontSize={2.6} textAnchor="middle" fill={GATE} fontFamily={FONT}>
        {label}
      </text>
    </>
  );
}

/** Cones (with labels), gates and optionally pivots: the layout every panel repeats. */
function LayoutArt({ track, fit, bw }: { track: Track; fit: Fit; bw?: boolean }) {
  const r = Math.max(CONE_R, 0.7 / fit.k);
  const fs = 2.8;
  return (
    <>
      <GateArt gate={track.start} fit={fit} label={track.finish ? 'S' : 'S/G'} />
      {track.finish && <GateArt gate={track.finish} fit={fit} label="G" />}
      <World fit={fit}>
        {track.cones.map((c) => (
          <circle key={c.id} cx={c.x} cy={c.y} r={r} fill={bw ? '#000' : CONE} />
        ))}
      </World>
      {track.cones.map((c) => {
        const p = toPaper(fit, c);
        return (
          <text key={c.id} x={p.x + r * fit.k + 0.6} y={p.y - r * fit.k - 0.3} fontSize={fs} fontWeight={700} fill="#1d1d1f" fontFamily={FONT}>
            {c.label ?? c.id}
          </text>
        );
      })}
      {track.print?.showPivots &&
        track.pivots.map((q) => {
          const p = toPaper(fit, q);
          return (
            <g key={q.id} stroke="#adb5bd" strokeWidth={0.3}>
              <line x1={p.x - 1.2} y1={p.y} x2={p.x + 1.2} y2={p.y} />
              <line x1={p.x} y1={p.y - 1.2} x2={p.x} y2={p.y + 1.2} />
              <text x={p.x + 1.4} y={p.y - 0.8} fontSize={2.2} fill="#868e96" stroke="none" fontFamily={FONT}>
                {q.id}
              </text>
            </g>
          );
        })}
    </>
  );
}

function arrowHead(at: { x: number; y: number }, heading: number, size = 2.4): string {
  // Paper y points down, so the paper heading is −heading.
  const c = Math.cos(-heading);
  const s = Math.sin(-heading);
  const tip = { x: at.x + c * size * 0.6, y: at.y + s * size * 0.6 };
  const l = { x: at.x - c * size * 0.6 - s * size * 0.45, y: at.y - s * size * 0.6 + c * size * 0.45 };
  const r = { x: at.x - c * size * 0.6 + s * size * 0.45, y: at.y - s * size * 0.6 - c * size * 0.45 };
  return `${tip.x},${tip.y} ${l.x},${l.y} ${r.x},${r.y}`;
}

/** One panel: layout, the panel's part of the route in colour runs, markers, number. */
export function PanelArt({ ctx, panel, index, box }: { ctx: SheetContext; panel: Panel; index: number; box: Box }) {
  const { track, path, cands } = ctx;
  const ps = track.print ?? { showPivots: false };
  const fit = fitBox(ctx.bounds, box);
  const off = segOffsets(path);
  // Colour runs: the route changes colour at each straight's midpoint (break candidate).
  const cuts = cands.filter((c) => c.s > panel.s0 + 1e-6 && c.s < panel.s1 - 1e-6).map((c) => c.s);
  const edges = [panel.s0, ...cuts, panel.s1];
  const runs: { segs: Seg[]; i: number }[] = edges.slice(0, -1).map((a, i) => ({ segs: slicePath(path, a, edges[i + 1]!, off), i }));
  const lw = ROUTE_W / fit.k;
  const cw = CASING_W / fit.k;
  const startPt = sampleAt(path, panel.s0, off);
  const endPt = sampleAt(path, panel.s1, off);
  const sp = toPaper(fit, startPt.p);
  const ep = toPaper(fit, endPt.p);
  const lapTurns = path.turns.map((t, k) => ({ t, k })).filter(({ t, k }) => k >= panel.k0 && k < panel.k1 && t.extraLaps > 0);
  const colour = (i: number) => (ps.bw ? '#1d1d1f' : ROUTE_COLOURS[i % ROUTE_COLOURS.length]!);
  const dash = (i: number) => (ps.bw ? BW_DASH[i % BW_DASH.length]!.split(' ').map((v) => +v / fit.k).join(' ') : undefined);

  return (
    <g>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#fff" stroke="#dee2e6" strokeWidth={0.3} />
      <LayoutArt track={track} fit={fit} bw={ps.bw} />
      <World fit={fit}>
        {ps.context && panel.s0 > 0 && <path d={segsToD(slicePath(path, 0, panel.s0, off))} fill="none" stroke="#ced4da" strokeWidth={lw * 0.8} strokeLinejoin="round" />}
        {runs.map(({ segs, i }) => (
          <g key={i}>
            <path d={segsToD(segs)} fill="none" stroke="#fff" strokeWidth={cw} strokeLinejoin="round" />
            <path d={segsToD(segs)} fill="none" stroke={colour(i)} strokeWidth={lw} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash(i)} />
          </g>
        ))}
      </World>
      {/* Start marker (a dot; the first panel starts in the gate) and the end arrowhead. */}
      {index > 0 && <circle cx={sp.x} cy={sp.y} r={1.1} fill={colour(0)} stroke="#fff" strokeWidth={0.4} />}
      <polygon points={arrowHead(ep, endPt.heading)} fill={colour(runs.length - 1)} stroke="#fff" strokeWidth={0.3} />
      {lapTurns.map(({ t, k }) => {
        const p = toPaper(fit, t.anchor);
        return (
          <text key={k} x={p.x - 1} y={p.y + 4.2} fontSize={2.6} fontWeight={700} textAnchor="end" fill="#495057" fontFamily={FONT}>
            ×{t.extraLaps + 1}
          </text>
        );
      })}
      <text x={box.x + 2.5} y={box.y + 9} fontSize={9} fontWeight={800} fill="#1d1d1f" fontFamily={FONT}>
        {index + 1}
      </text>
      {ctx.onToggleBreak &&
        cands
          .filter((c) => c.s >= panel.s0 - 1e-6 && c.s <= panel.s1 + 1e-6)
          .map((c) => {
            const p = toPaper(fit, sampleAt(path, c.s, off).p);
            const on = Math.abs(c.s - panel.s0) < 1e-6 || Math.abs(c.s - panel.s1) < 1e-6;
            return (
              <circle
                key={c.k}
                className="break-marker"
                cx={p.x}
                cy={p.y}
                r={on ? 1.6 : 1.2}
                fill={on ? '#1d1d1f' : '#fff'}
                stroke="#1d1d1f"
                strokeWidth={0.35}
                onClick={() => ctx.onToggleBreak!(c)}
              >
                <title>{on ? S.sheet.breakRemove : S.sheet.breakAdd}</title>
              </circle>
            );
          })}
    </g>
  );
}

function ScaleBarArt({ x, y, k }: { x: number; y: number; k: number }) {
  const len = niceLength(30 / k);
  const w = len * k;
  return (
    <g stroke="#1d1d1f" strokeWidth={0.3}>
      <line x1={x} y1={y} x2={x + w} y2={y} />
      <line x1={x} y1={y - 1} x2={x} y2={y + 1} />
      <line x1={x + w} y1={y - 1} x2={x + w} y2={y + 1} />
      <text x={x + w + 1.5} y={y + 1} fontSize={2.6} stroke="none" fill="#1d1d1f" fontFamily={FONT}>
        {len} {S.u.m}
      </text>
    </g>
  );
}

function Frame({ ctx, pageNo, pageCount, k, children }: { ctx: SheetContext; pageNo: number; pageCount: number; k: number; children: ReactNode }) {
  const { w, h } = ctx.spec;
  return (
    <>
      <rect x={0} y={0} width={w} height={h} fill="#fff" />
      <text x={MARGIN} y={MARGIN + 6} fontSize={6} fontWeight={800} fill="#1d1d1f" fontFamily={FONT}>
        {ctx.track.name}
      </text>
      <text x={w - MARGIN} y={MARGIN + 6} fontSize={3} textAnchor="end" fill="#495057" fontFamily={FONT}>
        {[ctx.date, ...ctx.meta].join('   ·   ')}
      </text>
      {children}
      <ScaleBarArt x={MARGIN} y={h - MARGIN - FOOTER / 2 + 1} k={k} />
      <text x={w - MARGIN} y={h - MARGIN - FOOTER / 2 + 2} fontSize={2.8} textAnchor="end" fill="#868e96" fontFamily={FONT}>
        {S.sheet.page(pageNo, pageCount)}
      </text>
    </>
  );
}

/** Coordinates for crews: label, x, y, distance and bearing from the start gate. */
export function setupRows(track: Track): { label: string; x: number; y: number; dist: number; bearing: number }[] {
  const o = gateToWorld(track.start, 0, 0);
  const ax = gateToWorld(track.start, 0, 1);
  const axis = Math.atan2(ax.y - o.y, ax.x - o.x);
  const pts = [...track.cones.map((c) => ({ label: c.label ?? c.id, x: c.x, y: c.y })), ...(track.print?.showPivots ? track.pivots.map((p) => ({ label: p.id, x: p.x, y: p.y })) : [])];
  return pts.map((p) => {
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    // Bearing: 0° straight down the course, positive to the right (clockwise).
    let b = ((axis - Math.atan2(dy, dx)) * 180) / Math.PI;
    b = ((((b + 180) % 360) + 360) % 360) - 180;
    return { label: p.label, x: p.x, y: p.y, dist: Math.hypot(dx, dy), bearing: Math.abs(b) < 0.05 ? 0 : b };
  });
}

function SetupSheet({ ctx, pageNo, pageCount }: { ctx: SheetContext; pageNo: number; pageCount: number }) {
  const { w, h } = ctx.spec;
  const landscape = w > h;
  const top = MARGIN + HEADER;
  const avail = h - top - MARGIN - FOOTER;
  const draw: Box = landscape ? { x: MARGIN, y: top, w: (w - 2 * MARGIN) * 0.58, h: avail } : { x: MARGIN, y: top, w: w - 2 * MARGIN, h: avail * 0.55 };
  const table: Box = landscape ? { x: draw.x + draw.w + 8, y: top, w: w - MARGIN - (draw.x + draw.w + 8), h: avail } : { x: MARGIN, y: top + draw.h + 6, w: w - 2 * MARGIN, h: avail - draw.h - 6 };
  const fit = fitBox(ctx.bounds, draw);
  const b = ctx.bounds;
  const lines: ReactNode[] = [];
  for (let x = Math.ceil(b.minX); x <= b.maxX; x++) lines.push(<line key={`x${x}`} x1={x} y1={b.minY} x2={x} y2={b.maxY} stroke={x % 5 === 0 ? '#ced4da' : '#eef0f2'} strokeWidth={0.2 / fit.k} />);
  for (let y = Math.ceil(b.minY); y <= b.maxY; y++) lines.push(<line key={`y${y}`} x1={b.minX} y1={y} x2={b.maxX} y2={y} stroke={y % 5 === 0 ? '#ced4da' : '#eef0f2'} strokeWidth={0.2 / fit.k} />);
  const rows = setupRows(ctx.track);
  const rowH = Math.min(5, (table.h - 14) / Math.max(1, rows.length + 1));
  const fs = Math.min(3, rowH * 0.7);
  const colX = [0, 0.18, 0.38, 0.6, 0.82].map((f) => table.x + f * table.w);
  const head = S.sheet.head;
  return (
    <Frame ctx={ctx} pageNo={pageNo} pageCount={pageCount} k={fit.k}>
      <text x={MARGIN} y={MARGIN + 11} fontSize={3} fill="#495057" fontFamily={FONT}>
        {S.sheet.setup}
      </text>
      <World fit={fit}>{lines}</World>
      <LayoutArt track={ctx.track} fit={fit} />
      <g fontFamily={FONT} fontSize={fs} fill="#1d1d1f">
        {head.map((t, i) => (
          <text key={t} x={colX[i]! + (i ? table.w * 0.17 : 0)} y={table.y + rowH} textAnchor={i ? 'end' : 'start'} fontWeight={700}>
            {t}
          </text>
        ))}
        <line x1={table.x} y1={table.y + rowH + 1} x2={table.x + table.w} y2={table.y + rowH + 1} stroke="#1d1d1f" strokeWidth={0.25} />
        {rows.map((r, q) => {
          const y = table.y + rowH * (q + 2) + 0.5;
          const cells = [r.label, r.x.toFixed(2), r.y.toFixed(2), r.dist.toFixed(2), `${r.bearing >= 0 ? '+' : '−'}${Math.abs(r.bearing).toFixed(1)}°`];
          return cells.map((t, i) => (
            <text key={`${q}-${i}`} x={colX[i]! + (i ? table.w * 0.17 : 0)} y={y} textAnchor={i ? 'end' : 'start'} fontWeight={i ? 400 : 700}>
              {t}
            </text>
          ));
        })}
        {S.sheet.note.split('; ').map((line, i, all) => (
          <text key={i} x={table.x} y={table.y + rowH * (rows.length + 2) + 5 + i * 3.4} fontSize={2.5} fill="#495057">
            {line + (i < all.length - 1 ? ';' : '')}
          </text>
        ))}
      </g>
    </Frame>
  );
}

/** One printed page as a standalone SVG (width/height in mm). */
export function PageSvg({ ctx, page, pageNo, pageCount }: { ctx: SheetContext; page: Page; pageNo: number; pageCount: number }) {
  const { w, h, cells } = ctx.spec;
  const k = cells[0] ? fitBox(ctx.bounds, cells[0]).k : 1;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="print-page" width={`${w}mm`} height={`${h}mm`} viewBox={`0 0 ${w} ${h}`}>
      {page.kind === 'setup' ? (
        <SetupSheet ctx={ctx} pageNo={pageNo} pageCount={pageCount} />
      ) : (
        <Frame ctx={ctx} pageNo={pageNo} pageCount={pageCount} k={k}>
          {page.panels.map(({ panel, index }, q) => (
            <PanelArt key={index} ctx={ctx} panel={panel} index={index} box={cells[q]!} />
          ))}
        </Frame>
      )}
    </svg>
  );
}

/**
 * Panels side by side as one standalone SVG (a strip; one panel for a single PNG). Each
 * panel has the size of a page cell, so lines and text match the printed page.
 */
export function StripSvg({ ctx, items, pxPerMm }: { ctx: SheetContext; items: { panel: Panel; index: number }[]; pxPerMm: number }) {
  const cell = ctx.spec.cells[0] ?? { x: 0, y: 0, w: 90, h: 160 };
  const gap = 3;
  const w = items.length * cell.w + (items.length + 1) * gap;
  const h = cell.h + 2 * gap;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={w * pxPerMm} height={h * pxPerMm} viewBox={`0 0 ${w} ${h}`}>
      <rect x={0} y={0} width={w} height={h} fill="#fff" />
      {items.map(({ panel, index }, q) => (
        <PanelArt key={index} ctx={ctx} panel={panel} index={index} box={{ x: gap + q * (cell.w + gap), y: gap, w: cell.w, h: cell.h }} />
      ))}
    </svg>
  );
}
