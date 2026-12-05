/** Print mode sidebar: page options, panel splitting, print and export. */
import { useState } from 'react';
import { useEditor } from '../app/store';
import { S } from '../app/strings';
import type { PanelsPerPage, Paper, PrintSettings } from '../model/types';
import { baseName, download, pagesSvg, stripPng } from './export';
import type { Page } from './layout';
import { badness } from './paginate';
import type { SheetContext } from './PrintSheets';

export function PrintPanel({ ctx, pages }: { ctx: SheetContext; pages: Page[] }) {
  const ps: PrintSettings = ctx.track.print ?? { showPivots: false };
  const set = (patch: Partial<PrintSettings>) => useEditor.getState().apply((t) => ({ ...t, print: { ...(t.print ?? { showPivots: false }), ...patch } }));
  const manual = !!ctx.track.route.printSplits?.length;
  const [busy, setBusy] = useState('');
  const run = (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    fn()
      .catch((e: unknown) => alert(String(e)))
      .finally(() => setBusy(''));
  };
  const name = baseName(ctx.track.name);
  const check = (key: 'bw' | 'context' | 'showPivots' | 'setupSheet', label: string) => (
    <label className="check">
      <input type="checkbox" checked={!!ps[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      {label}
    </label>
  );

  return (
    <section className="section">
      <h2>{S.print.title}</h2>
      <div className="row">
        <select value={ps.paper ?? 'a4'} onChange={(e) => set({ paper: e.target.value as Paper })} title={S.print.paper}>
          <option value="a4">A4</option>
          <option value="letter">Letter</option>
        </select>
        <select value={ps.landscape ?? true ? 'l' : 'p'} onChange={(e) => set({ landscape: e.target.value === 'l' })} title={S.print.orientation}>
          <option value="l">{S.print.landscape}</option>
          <option value="p">{S.print.portrait}</option>
        </select>
        <select value={ps.perPage ?? 3} onChange={(e) => set({ perPage: +e.target.value as PanelsPerPage })} title={S.print.perPage}>
          {[1, 2, 3, 4, 6].map((n) => (
            <option key={n} value={n}>
              {S.print.perPageN(n)}
            </option>
          ))}
        </select>
      </div>
      <div className="checks">
        {check('bw', S.print.bw)}
        {check('context', S.print.context)}
        {check('showPivots', S.print.showPivots)}
        {check('setupSheet', S.print.setupSheet)}
      </div>

      <h2>{S.print.panels(ctx.panels.length)}</h2>
      <ol className="panel-list">
        {ctx.panels.map((p, i) => {
          const b = badness(p.cost);
          return (
            <li key={i} className={b > 1 ? 'over' : ''}>
              {S.print.panelRow(p.k1 - p.k0, p.cost.crossings + p.cost.revisits, p.cost.overdraw)}
            </li>
          );
        })}
      </ol>
      <p className="muted small">{manual ? S.print.manualHint : S.print.autoHint}</p>
      {manual && (
        <button onClick={() => useEditor.getState().apply((t) => ({ ...t, route: { ...t.route, printSplits: undefined } }))}>{S.print.auto}</button>
      )}

      <h2>{S.print.output}</h2>
      <div className="row wrap">
        <button className="primary" onClick={() => window.print()}>
          {S.print.print}
        </button>
        <button disabled={!!busy} onClick={() => run('svg', async () => download(`${name}.svg`, new Blob([await pagesSvg(ctx, pages)], { type: 'image/svg+xml' })))}>
          SVG
        </button>
        <button disabled={!!busy} onClick={() => run('strip', async () => download(`${name}-panels.png`, await stripPng(ctx)))}>
          {S.print.pngStrip}
        </button>
        <button
          disabled={!!busy}
          onClick={() =>
            run('png', async () => {
              for (const [i, panel] of ctx.panels.entries()) download(`${name}-${i + 1}.png`, await stripPng(ctx, [{ panel, index: i }]));
            })
          }
        >
          {S.print.pngEach}
        </button>
      </div>
      <p className="muted small">{busy ? S.print.working : S.print.pdfHint}</p>
    </section>
  );
}
