/** SPEC §9.4: print tests P1–P4 (P5 is the browser smoke test). */
import { describe, expect, it } from 'vitest';
import { solveFluid } from '../../src/fluid/solver';
import { buildPath } from '../../src/geometry/route';
import { segOffsets, segPointAt } from '../../src/geometry/sample';
import { slicePath } from '../../src/geometry/slice';
import type { Path } from '../../src/geometry/types';
import { FIGURES, parseRoute } from '../../src/model/fixtures/figures';
import { insertTurn } from '../../src/model/routeOps';
import { parseTrack, serializeTrack } from '../../src/model/schema';
import { courseBounds, fitBox, pageSpec, pages } from '../../src/print/layout';
import { breakCandidates, paginate, panelCost } from '../../src/print/paginate';
import { setupRows } from '../../src/print/PrintSheets';

const gp8 = () => structuredClone(FIGURES.gp8!);
const rotation = () => {
  const t = structuredClone(FIGURES.rotation!);
  t.route.turns = parseRoute('A L x2, B R x2, A L');
  return t;
};
const ends = (path: Path, s0: number, s1: number) => {
  const segs = slicePath(path, s0, s1);
  const first = segs[0]!;
  const last = segs[segs.length - 1]!;
  return { a: segPointAt(first, 0).p, b: segPointAt(last, last.len).p, len: segs.reduce((x, s) => x + s.len, 0) };
};

describe('print pagination', () => {
  it('P1: every break falls on a straight of the f = 0 path', () => {
    for (const t of [gp8(), rotation()]) {
      const path = buildPath(t);
      const off = segOffsets(path);
      const cands = breakCandidates(path);
      expect(cands.length).toBe(path.turns.length - 1);
      for (const c of cands) {
        const i = path.segs.findIndex((s, q) => c.s >= off[q]! - 1e-9 && c.s <= off[q]! + s.len + 1e-9);
        expect(path.segs[i]!.kind).toBe('line');
      }
      for (const p of paginate(t, path).slice(1)) expect(cands.some((c) => Math.abs(c.s - p.s0) < 1e-9)).toBe(true);
    }
  });

  it('P2: the panels joined back together give exactly the full path', () => {
    for (const t of [gp8(), rotation()]) {
      for (const path of [buildPath(t), solveFluid(t, 0.5).path]) {
        const panels = paginate(t, path);
        expect(panels[0]!.s0).toBe(0);
        expect(panels[panels.length - 1]!.s1).toBeCloseTo(path.length, 9);
        let total = 0;
        for (let i = 0; i < panels.length; i++) {
          const p = panels[i]!;
          if (i) expect(p.s0).toBe(panels[i - 1]!.s1);
          const e = ends(path, p.s0, p.s1);
          total += e.len;
          if (i) {
            const prev = ends(path, panels[i - 1]!.s0, panels[i - 1]!.s1);
            expect(Math.hypot(prev.b.x - e.a.x, prev.b.y - e.a.y)).toBeLessThan(1e-9);
          }
        }
        expect(total).toBeCloseTo(path.length, 9);
      }
    }
  });

  it('P3: all panels of a course share one scale and crop', () => {
    const t = gp8();
    const path = buildPath(t);
    const b = courseBounds(t, path);
    for (const perPage of [1, 2, 3, 4, 6] as const) {
      const spec = pageSpec({ showPivots: false, perPage });
      const fits = spec.cells.map((c) => fitBox(b, c));
      for (const f of fits) {
        expect(f.k).toBeCloseTo(fits[0]!.k, 12);
        expect(f.b).toBe(b);
      }
    }
    expect(pages(paginate(t, path), { showPivots: false, perPage: 3 }).length).toBe(Math.ceil(paginate(t, path).length / 3));
  });

  it('P4: manual breaks survive save/load and follow turn insertion', () => {
    const t = gp8();
    t.route.printSplits = [4, 8];
    const back = parseTrack(JSON.parse(serializeTrack(t)));
    expect(back.route.printSplits).toEqual([4, 8]);
    const panels = paginate(back, buildPath(back));
    expect(panels.map((p) => p.k0)).toEqual([0, 4, 8]);
    // Inserting a turn before turn 2 shifts the breaks with their turns.
    const ins = insertTurn(back, 2, { at: { cone: 'A' }, dir: 'L' }).track;
    expect(ins.route.printSplits).toEqual([5, 9]);
  });

  it('crossings at real angles count; laps on one circle do not', () => {
    const path = buildPath(rotation());
    const c = panelCost(path, 0, path.length, 0, path.turns.length);
    expect(c.crossings).toBeLessThan(5);
    const g = buildPath(gp8());
    expect(panelCost(g, 0, g.length, 0, g.turns.length).crossings).toBeGreaterThanOrEqual(9);
  });

  it('setup sheet rows: distance and bearing from the start gate', () => {
    const t = gp8();
    const rows = setupRows(t);
    const a = rows.find((r) => r.label === 'A')!;
    expect(a.bearing).toBeCloseTo(0, 6); // straight down the course
    expect(a.dist).toBeCloseTo(3, 6);
  });
});

describe('course bounds', () => {
  it('a fluid line (near-straight arcs of huge radius) keeps a tight crop', () => {
    const t = gp8();
    const geo = courseBounds(t, buildPath(t));
    const fl = courseBounds(t, solveFluid(t, 0.5).path);
    expect(fl.maxX - fl.minX).toBeLessThan(geo.maxX - geo.minX + 3);
    expect(fl.maxY - fl.minY).toBeLessThan(geo.maxY - geo.minY + 3);
  });
});
