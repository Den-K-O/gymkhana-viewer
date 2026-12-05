/** Print mode: the pages on screen (and the only thing the browser prints). */
import { useEditor } from '../app/store';
import type { PrintSettings } from '../model/types';
import { PAPER_MM, type Page } from './layout';
import type { BreakPoint } from './paginate';
import { PageSvg, type SheetContext } from './PrintSheets';

/** Toggle a manual break. The first toggle starts from the automatic breaks. */
export function toggleBreak(ctx: SheetContext, c: BreakPoint) {
  useEditor.getState().apply((t) => {
    const current = t.route.printSplits?.length ? t.route.printSplits : ctx.panels.slice(1).map((p) => ctx.path.turns[p.k0]!.src);
    const has = current.includes(c.src);
    const next = has ? current.filter((s) => s !== c.src) : [...current, c.src].sort((a, b) => a - b);
    // An empty manual list would read as "auto"; keep a single panel explicit with −1.
    return { ...t, route: { ...t.route, printSplits: next.length ? next : [-1] } };
  });
}

function pageCss(s: PrintSettings): string {
  const [a, b] = PAPER_MM[s.paper ?? 'a4'];
  const land = s.landscape ?? true;
  return `@page { size: ${land ? a : b}mm ${land ? b : a}mm; margin: 0; }`;
}

export function PrintView({ ctx, pages }: { ctx: SheetContext; pages: Page[] }) {
  const live = { ...ctx, onToggleBreak: (c: BreakPoint) => toggleBreak(ctx, c) };
  return (
    <div className="print-view">
      <style>{pageCss(ctx.track.print ?? { showPivots: false })}</style>
      {pages.map((page, i) => (
        <div className="print-sheet" key={i}>
          <PageSvg ctx={live} page={page} pageNo={i + 1} pageCount={pages.length} />
        </div>
      ))}
    </div>
  );
}
