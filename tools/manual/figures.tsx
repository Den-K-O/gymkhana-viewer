/**
 * Diagrams for the user manual (docs/manual/img/*.svg), drawn with the app's own geometry
 * so they always match what the editor computes. Regenerate with `npm run manual:figures`.
 *
 * World coordinates are metres with +y down the course; course art is drawn inside a
 * `scale(1,-1)` group (as in the editor), and text is placed outside it at (x, −y).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { segsToD } from '../../src/editor/svgPath';
import { solveFluid } from '../../src/fluid/solver';
import { finishTerminal, gateCones, gateToWorld, startTerminal } from '../../src/geometry/gate';
import { buildPath } from '../../src/geometry/route';
import { sampleAt, segOffsets } from '../../src/geometry/sample';
import type { Path } from '../../src/geometry/types';
import { add, fromAngle, scale, sub, type Vec } from '../../src/geometry/vec';
import { defaultGate, defaultParams, emptyTrack } from '../../src/model/defaults';
import { FIGURES, makeTrack, parseRoute } from '../../src/model/fixtures/figures';
import type { Gate, Track, TrackParams } from '../../src/model/types';
import { heatColor } from '../../src/preview/PreviewLayer';
import { pages } from '../../src/print/layout';
import { PageSvg } from '../../src/print/PrintSheets';
import { buildSheetContext } from '../../src/print/usePrintModel';
import { simulate } from '../../src/sim/speed';
import { LANG } from '../../src/app/i18n';
import { S } from '../../src/app/strings';

const UK: Record<string, string> = {
  '+y  (down the course)': '+y  (уздовж траси)',
  'start gate': 'стартові ворота',
  'origin: centre of the\ngate’s front edge': 'початок: середина\nпереднього краю воріт',
  'Course coordinates': 'Координати траси',
  'Box (4 cones)': 'Коробка\n(4 конуси)',
  'Box with S/G lanes\n(6 cones)': 'Коробка з S/G\n(6 конусів)',
  'Line (2 cones)': 'Лінія\n(2 конуси)',
  'out': 'виїзд',
  'start/finish point\n1 m behind the line': 'точка старту/фінішу\n1 м за лінією',
  'start/finish': 'старт/фініш',
  'Gate types': 'Типи воріт',
  'A L: left turn': 'A Л: лівий поворот',
  'cone on the rider’s left, anticlockwise': 'конус ліворуч від райдера,\nпроти годинникової',
  'A R: right turn': 'A П: правий поворот',
  'cone on the rider’s right, clockwise': 'конус праворуч від райдера,\nза годинниковою',
  'Left and right turns': 'Ліві й праві повороти',
  'click here': 'клацніть тут',
  'L turn': 'поворот Л',
  'bike passes on\nthe cone’s right': 'мотоцикл іде\nправоруч\nвід конуса',
  'R turn': 'поворот П',
  'bike passes on\nthe cone’s left': 'мотоцикл іде\nліворуч\nвід конуса',
  'approach (from the start or\nthe previous turn)': 'під’їзд (від старту або\nпопереднього повороту)',
  'Choosing the side of a cone': 'Вибір боку конуса',
  'touch': 'дотик',
  'centre': 'центр',
  'centre = cone A': 'центр = конус A',
  'wide: the line keeps R from the cone': 'широко: лінія тримає R від конуса',
  'tight: the line passes c from the cone': 'щільно: лінія проходить за c від конуса',
  'On the cone': 'На конусі',
  'Graze (default)': 'Впритул (типово)',
  'Turn centre: on the cone or graze': 'Центр повороту: на конусі чи впритул',
  'tangent straight': 'дотична пряма',
  'turn circle, radius R': 'коло повороту, радіус R',
  'Geometric line: turn circles joined by tangents': 'Геометрична лінія: кола поворотів, з’єднані дотичними',
  'fluidity 0 (geometric)': 'плавність 0',
  'fluidity 0.5': 'плавність 0.5',
  'fluidity 1 (fluid)': 'плавність 1',
  'The same route at three fluidity settings': 'Той самий маршрут за трьох значень плавності',
  'P1: free pivot': 'P1: вільний центр',
  'a turn centre in open space': 'центр повороту без конуса',
  'A free pivot': 'Вільний центр',
  'A left circle and a right circle this close\nhave no common straight line': 'Ліве й праве кола так близько\nне мають спільної прямої',
  'No tangent between opposite turns': 'Немає дотичної між протилежними поворотами',
  'slow': 'повільно',
  start: 'старт',
  'Speed colours on GP-8': 'Кольори швидкості на GP-8',
  'Speed': 'Швидкість',
  'Lean (+ left, − right)': 'Нахил (+ ліворуч, − праворуч)',
  'distance along the route, m': 'відстань уздовж маршруту, м',
  'Speed and lean along GP-8 (club rider)': 'Швидкість і нахил уздовж GP-8 (клубний райдер)',
};
/** A label in the figure language (GYMKHANA_LANG, see figures.mjs). */
const tx = (en: string) => (LANG === 'uk' ? (UK[en] ?? en) : en);


/** Pixels per metre of course art. */
const PX = 30;
const f = (n: number) => +n.toFixed(3);

const STYLE = `
.bg{fill:#fff}
.route{fill:none;stroke:#e8590c;stroke-width:.09;stroke-linejoin:round;stroke-linecap:round}
.route.blue{stroke:#1c7ed6}
.route.grey{stroke:#868e96;stroke-dasharray:.25 .15}
.route.faint{stroke-opacity:.35}
.route.bad{stroke:#c92a2a;stroke-dasharray:.25 .15}
.chev{fill:none;stroke:#e8590c;stroke-width:.07;stroke-linejoin:round;stroke-linecap:round}
.chev.blue{stroke:#1c7ed6}
.cone{fill:#d6336c;stroke:#fff;stroke-width:.03}
.gcone{fill:#495057;stroke:#fff;stroke-width:.03}
.gate{fill:none;stroke:#495057;stroke-width:.05}
.circ{fill:none;stroke:#868e96;stroke-width:.03;stroke-dasharray:.15 .1}
.circ.bad{stroke:#c92a2a}
.clr{fill:#d6336c;fill-opacity:.08;stroke:#d6336c;stroke-width:.025;stroke-dasharray:.08 .06}
.grid{stroke:#f1f3f5;stroke-width:.03}
.grid.major{stroke:#dee2e6}
.dim{stroke:#1d1d1f;stroke-width:.03;fill:none}
.axis{stroke:#1d1d1f;stroke-width:.05;fill:none}
.dot{fill:#1d1d1f}
.start{fill:#2b8a3e}
.goal{fill:#c92a2a}
.pivot{fill:#fff;stroke:#7048e8;stroke-width:.06}
.zoneL{fill:#e8590c;fill-opacity:.12}
.zoneR{fill:#1c7ed6;fill-opacity:.12}
text{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;fill:#1d1d1f;font-size:.42px}
.lbl{font-weight:600;fill:#495057}
.cap{font-size:.5px;font-weight:600}
.note{fill:#495057;font-size:.36px}
.small{font-size:.32px}
.halo{paint-order:stroke;stroke:#fff;stroke-width:.14px;stroke-linejoin:round}
`;

interface View {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** A standalone SVG document showing world rectangle `v`. */
function doc(v: View, body: string, title: string, px = PX): string {
  const w = v.maxX - v.minX;
  const h = v.maxY - v.minY;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * px)}" height="${Math.round(h * px)}" ` +
    `viewBox="${f(v.minX)} ${f(-v.maxY)} ${f(w)} ${f(h)}" role="img"><title>${esc(title)}</title>` +
    `<defs><style>${STYLE}</style>` +
    `<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1d1d1f"/></marker>` +
    `</defs><rect class="bg" x="${f(v.minX)}" y="${f(-v.maxY)}" width="${f(w)}" height="${f(h)}"/>${body}</svg>\n`
  );
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Course art in world coordinates (flipped group). */
const geo = (inner: string) => `<g transform="scale(1 -1)">${inner}</g>`;
const shift = (dx: number, inner: string) => `<g transform="translate(${f(dx)} 0)">${inner}</g>`;

const circle = (p: Vec, r: number, cls: string) => `<circle class="${cls}" cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r)}"/>`;
const line = (a: Vec, b: Vec, cls: string, arrow = false) =>
  `<line class="${cls}" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}"${arrow ? ' marker-end="url(#ah)"' : ''}/>`;

interface TextOpts {
  anchor?: 'start' | 'middle' | 'end';
  cls?: string;
  dy?: number;
}
/** Text at world point p (outside the flipped group). Multiple lines split on \n. */
function text(p: Vec, s: string, o: TextOpts = {}): string {
  const lines = s.split('\n');
  const cls = `halo ${o.cls ?? ''}`.trim();
  const y0 = -p.y + (o.dy ?? 0);
  return lines
    .map((l, i) => `<text class="${cls}" x="${f(p.x)}" y="${f(y0 + i * 0.5)}" text-anchor="${o.anchor ?? 'start'}">${esc(l)}</text>`)
    .join('');
}

function gateArt(g: Gate): string {
  const w = g.width / 2;
  const d = g.depth;
  const pts =
    g.type === 'line2'
      ? [gateToWorld(g, -w, 0), gateToWorld(g, w, 0)]
      : [gateToWorld(g, -w, 0), gateToWorld(g, w, 0), gateToWorld(g, w, -d), gateToWorld(g, -w, -d)];
  const ptsAttr = pts.map((p) => `${f(p.x)},${f(p.y)}`).join(' ');
  let s = g.type === 'line2' ? `<polyline class="gate" points="${ptsAttr}"/>` : `<polygon class="gate" points="${ptsAttr}"/>`;
  if (g.type === 'box6-lanes') s += line(gateToWorld(g, 0, 0), gateToWorld(g, 0, -d), 'gate');
  for (const p of gateCones(g)) s += circle(p, 0.16, 'gcone');
  return s;
}

/** Gate, cones and pivots of a track (course art; labels separately). */
function courseArt(t: Track): string {
  let s = gateArt(t.start);
  if (t.finish) s += gateArt(t.finish);
  for (const p of t.pivots) s += pivotArt(p);
  for (const c of t.cones) s += circle(c, 0.16, 'cone');
  return s;
}

function pivotArt(p: Vec): string {
  const r = 0.22;
  return `<polygon class="pivot" points="${f(p.x)},${f(p.y + r)} ${f(p.x + r)},${f(p.y)} ${f(p.x)},${f(p.y - r)} ${f(p.x - r)},${f(p.y)}"/>`;
}

function coneLabels(t: Track, dx = 0.3, dy = 0.15): string {
  return t.cones.map((c) => text({ x: c.x + dx, y: c.y + dy }, c.label ?? c.id, { cls: 'lbl' })).join('');
}

const routeArt = (p: Path, cls = 'route') => `<path class="${cls}" d="${segsToD(p.segs)}"/>`;

/** Direction chevrons every `every` metres along the path. */
function chevrons(p: Path, every = 2.2, cls = 'chev', from = 1.2): string {
  const off = segOffsets(p);
  let s = '';
  for (let d = from; d < p.length - 0.5; d += every) {
    const smp = sampleAt(p, d, off);
    const fw = fromAngle(smp.heading);
    const lf = fromAngle(smp.heading + Math.PI / 2);
    const k = 0.22;
    const a = add(smp.p, add(scale(fw, -k), scale(lf, k)));
    const b = add(smp.p, scale(fw, k * 0.4));
    const c = add(smp.p, add(scale(fw, -k), scale(lf, -k)));
    s += `<polyline class="${cls}" points="${f(a.x)},${f(a.y)} ${f(b.x)},${f(b.y)} ${f(c.x)},${f(c.y)}"/>`;
  }
  return s;
}

function track(cones: [string, number, number][], route: string, gate: Partial<Gate> = {}, params: Partial<TrackParams> = {}): Track {
  const t = makeTrack('fig', { width: 1.5, depth: 3, ...gate }, cones, route);
  return { ...t, params: { ...defaultParams(), ...params } };
}

// ---------------------------------------------------------------------------------------

function coords(): string {
  const t = track([['A', 2.5, 5]], '');
  let grid = '';
  for (let x = -4; x <= 5; x++) grid += line({ x, y: -4 }, { x, y: 8.6 }, x === 0 ? 'grid major' : 'grid');
  for (let y = -4; y <= 8; y++) grid += line({ x: -4, y }, { x: 5, y }, y === 0 ? 'grid major' : 'grid');
  const body =
    geo(grid + courseArt(t) + line({ x: 0, y: 0 }, { x: 4.2, y: 0 }, 'axis', true) + line({ x: 0, y: 0 }, { x: 0, y: 8.2 }, 'axis', true) + circle({ x: 0, y: 0 }, 0.09, 'dot')) +
    text({ x: 4.3, y: 0.15 }, '+x', { cls: 'cap' }) +
    text({ x: 0.25, y: 8.05 }, tx('+y  (down the course)'), { cls: 'cap' }) +
    text({ x: -0.2, y: 0.25 }, '(0, 0)', { anchor: 'end', cls: 'note' }) +
    text({ x: 2.8, y: 5.1 }, 'A  (2.5, 5)', { cls: 'lbl' }) +
    text({ x: 0, y: -3.6 }, tx('start gate'), { anchor: 'middle', cls: 'note' }) +
    text({ x: 1.2, y: -1.4 }, tx('origin: centre of the\ngate’s front edge'), { cls: 'note' });
  return doc({ minX: -4.3, maxX: 7.3, minY: -4.3, maxY: 9 }, body, tx('Course coordinates'));
}

function gates(): string {
  const specs: [Partial<Gate>, string][] = [
    [{ type: 'box4', width: 1.5, depth: 3 }, tx('Box (4 cones)')],
    [{ type: 'box6-lanes', width: 2, depth: 3, startLane: 'right' }, tx('Box with S/G lanes\n(6 cones)')],
    [{ type: 'line2', width: 2, depth: 0 }, tx('Line (2 cones)')],
  ];
  let body = '';
  specs.forEach(([g, label], i) => {
    const gate = defaultGate({ ...g, x: 0, y: 0 });
    const t: Track = { ...emptyTrack(), start: gate };
    const s = startTerminal(t);
    const fin = finishTerminal(t);
    const lanes = gate.type === 'box6-lanes';
    let art = gateArt(gate) + line({ x: 0, y: 0.25 }, { x: 0, y: 1.9 }, 'dim', true) + circle(s.point, 0.13, 'start');
    if (lanes) art += circle(fin.point, 0.13, 'goal');
    let txt = text({ x: 0, y: -3.85 }, label, { anchor: 'middle', cls: 'cap' }) + text({ x: 0.2, y: 1.6 }, tx('out'), { cls: 'note' });
    txt += lanes
      ? text({ x: s.point.x, y: s.point.y - 0.6 }, 'S', { anchor: 'middle', cls: 'lbl' }) +
        text({ x: fin.point.x, y: fin.point.y - 0.6 }, 'G', { anchor: 'middle', cls: 'lbl' })
      : text({ x: s.point.x + 0.3, y: s.point.y - 0.12 }, gate.type === 'line2' ? tx('start/finish point\n1 m behind the line') : tx('start/finish'), { cls: 'note' });
    body += shift(i * 6.2, geo(art) + txt);
  });
  return doc({ minX: -2.4, maxX: 17, minY: -5.2, maxY: 2.5 }, body, tx('Gate types'));
}

function turnDirs(): string {
  const tl = track([['A', 0, 6]], 'A L');
  const tr = track([['A', 0, 6]], 'A R');
  const panel = (t: Track, cls: string, cap: string, sub: string) => {
    const p = buildPath(t);
    return (
      geo(courseArt(t) + routeArt(p, `route ${cls}`) + chevrons(p, 2.4, `chev ${cls}`)) +
      coneLabels(t, 0.25, -0.5) +
      text({ x: 0, y: -3.8 }, cap, { anchor: 'middle', cls: 'cap' }) +
      text({ x: 0, y: -4.4 }, sub, { anchor: 'middle', cls: 'note' })
    );
  };
  const body =
    panel(tl, '', tx('A L: left turn'), tx('cone on the rider’s left, anticlockwise')) +
    shift(8, panel(tr, 'blue', tx('A R: right turn'), tx('cone on the rider’s right, clockwise')));
  return doc({ minX: -4, maxX: 12, minY: -5, maxY: 9.6 }, body, tx('Left and right turns'));
}

function sideClick(): string {
  const t = track([['A', 0, 6]], '');
  const cone = t.cones[0]!;
  const st = startTerminal(t).point;
  const r = 3.4;
  const half = (side: 1 | -1, cls: string) =>
    `<path class="${cls}" d="M${cone.x} ${f(cone.y - r)} A${r} ${r} 0 0 ${side > 0 ? 1 : 0} ${cone.x} ${f(cone.y + r)} Z"/>`;
  const body =
    geo(half(1, 'zoneL') + half(-1, 'zoneR') + courseArt(t) + line(st, { x: 0, y: cone.y - 0.3 }, 'circ') + line({ x: 0, y: cone.y - r }, { x: 0, y: cone.y + r }, 'dim')) +
    text({ x: 1.75, y: 7.2 }, tx('click here'), { anchor: 'middle', cls: 'note' }) +
    text({ x: 1.75, y: 6.6 }, tx('L turn'), { anchor: 'middle', cls: 'cap' }) +
    text({ x: 1.75, y: 5.0 }, tx('bike passes on\nthe cone’s right'), { anchor: 'middle', cls: 'small' }) +
    text({ x: -1.75, y: 7.2 }, tx('click here'), { anchor: 'middle', cls: 'note' }) +
    text({ x: -1.75, y: 6.6 }, tx('R turn'), { anchor: 'middle', cls: 'cap' }) +
    text({ x: -1.75, y: 5.0 }, tx('bike passes on\nthe cone’s left'), { anchor: 'middle', cls: 'small' }) +
    text({ x: 0.25, y: 5.6 }, 'A', { cls: 'lbl' }) +
    text({ x: 0.25, y: 1.6 }, tx('approach (from the start or\nthe previous turn)'), { cls: 'note' }) +
    text({ x: 0, y: -3.7 }, tx('start'), { anchor: 'middle', cls: 'note' });
  return doc({ minX: -4, maxX: 5.4, minY: -4.1, maxY: 9.8 }, body, tx('Choosing the side of a cone'));
}

function centreModes(): string {
  const params = { turnRadius: 2, coneClearance: 0.6 };
  const panel = (mode: 'cone' | 'graze', cap: string) => {
    const t = track([['A', 0, 6]], 'A L', {}, { ...params, defaultCentre: mode });
    const p = buildPath(t);
    const turn = p.turns[0]!;
    const c = turn.centre;
    const cone = t.cones[0]!;
    // Radius drawn towards the far side of the arc.
    const rEnd = add(c, scale(fromAngle(Math.PI * 0.82), p.r));
    let art = circle(cone, t.params.coneClearance, 'clr') + circle(c, p.r, 'circ') + routeArt(p) + chevrons(p, 2.4) + courseArt(t);
    art += line(c, rEnd, 'dim', true) + circle(c, 0.07, 'dot');
    const rMid = scale(add(c, rEnd), 0.5);
    let txt = text({ x: rMid.x + 0.12, y: rMid.y - 0.45 }, 'R', { cls: 'cap' });
    if (turn.touch) {
      const out = scale(sub(turn.touch, cone), 1 / t.params.coneClearance);
      const lab = add(turn.touch, scale(out, 0.35));
      art += circle(turn.touch, 0.06, 'dot') + line(cone, turn.touch, 'dim');
      txt += text({ x: (cone.x + turn.touch.x) / 2 + 0.12, y: (cone.y + turn.touch.y) / 2 }, 'c', { cls: 'cap' });
      txt += text({ x: lab.x, y: lab.y + 0.15 }, tx('touch'), { anchor: 'middle', cls: 'small' });
      txt += text({ x: c.x + 0.2, y: c.y - 0.4 }, tx('centre'), { cls: 'note' });
      txt += text({ x: cone.x - 0.3, y: cone.y - 0.15 }, 'A', { anchor: 'end', cls: 'lbl' });
    } else {
      txt += text({ x: c.x + 0.3, y: c.y - 0.45 }, tx('centre = cone A'), { cls: 'note' });
    }
    return geo(art) + txt + text({ x: 0, y: 9.4 }, cap, { anchor: 'middle', cls: 'cap' }) + text({ x: 0, y: 8.85 }, sub2(mode), { anchor: 'middle', cls: 'small' });
  };
  const sub2 = (m: string) => (m === 'cone' ? tx('wide: the line keeps R from the cone') : tx('tight: the line passes c from the cone'));
  const body = panel('cone', tx('On the cone')) + shift(7, panel('graze', tx('Graze (default)')));
  return doc({ minX: -3.4, maxX: 10.4, minY: 2.6, maxY: 10 }, body, tx('Turn centre: on the cone or graze'), 44);
}

function tangents(): string {
  const t = track([['A', 0, 3], ['B', 0, 15]], 'A L, B R', { type: 'box6-lanes', width: 2, depth: 3, startLane: 'right' });
  const p = buildPath(t);
  let art = '';
  for (const k of p.turns) art += circle(k.centre, p.r, 'circ') + circle(k.centre, 0.07, 'dot');
  art += routeArt(p) + chevrons(p, 2.4) + courseArt(t);
  const mid = p.segs.find((s, i) => s.kind === 'line' && i > 1 && i < p.segs.length - 2);
  let txt = coneLabels(t, 0.3, 0.1);
  if (mid?.kind === 'line') {
    const m = scale(add(mid.a, mid.b), 0.5);
    txt += text({ x: m.x + 0.35, y: m.y }, tx('tangent straight'), { cls: 'note' });
  }
  const c1 = p.turns[1]!.centre;
  txt += text({ x: c1.x, y: c1.y + p.r + 0.35 }, tx('turn circle, radius R'), { anchor: 'middle', cls: 'note' });
  return doc({ minX: -4.6, maxX: 5.6, minY: -3.6, maxY: 18.2 }, geo(art) + txt, tx('Geometric line: turn circles joined by tangents'));
}

function fluidity(): string {
  const t = { ...FIGURES.gp8!, route: { turns: parseRoute('A L, B R, A L') } };
  const g = buildPath(t);
  const half = solveFluid(t, 0.5).path;
  const full = solveFluid(t, 1).path;
  const art = routeArt(g, 'route grey') + routeArt(half) + routeArt(full, 'route blue') + courseArt(t);
  const key = (y: number, cls: string, label: string) =>
    geo(line({ x: 3.6, y }, { x: 4.6, y }, `route ${cls}`)) + text({ x: 4.8, y: y - 0.14 }, label, { cls: 'note' });
  const body = geo(art) + coneLabels(t) + key(-0.6, 'grey', tx('fluidity 0 (geometric)')) + key(-1.3, '', tx('fluidity 0.5')) + key(-2, 'blue', tx('fluidity 1 (fluid)'));
  return doc({ minX: -4.4, maxX: 9.4, minY: -3.6, maxY: 18.4 }, body, tx('The same route at three fluidity settings'));
}

function pivot(): string {
  const t: Track = {
    ...track([['A', 0, 4], ['B', 0, 12]], ''),
    pivots: [{ id: 'P1', x: -4, y: 16 }],
  };
  t.route = { turns: parseRoute('A L, B R, P1 L') };
  const p = buildPath(t);
  const pv = t.pivots[0]!;
  const art = circle(p.turns[2]!.centre, p.r, 'circ') + routeArt(p) + chevrons(p, 2.6) + courseArt(t);
  const txt = coneLabels(t) + text({ x: pv.x, y: pv.y + p.r + 1.0 }, tx('P1: free pivot'), { anchor: 'middle', cls: 'cap' }) + text({ x: pv.x, y: pv.y + p.r + 0.45 }, tx('a turn centre in open space'), { anchor: 'middle', cls: 'note' });
  return doc({ minX: -7.4, maxX: 5, minY: -3.6, maxY: 19.9 }, geo(art) + txt, tx('A free pivot'));
}

function noTangent(): string {
  const t = track([['A', 0, 4], ['B', 0, 7]], 'A L, B R', {}, { defaultCentre: 'cone', turnRadius: 2 });
  const p = buildPath(t);
  let art = '';
  for (const k of p.turns) art += circle(k.centre, p.r, 'circ bad');
  for (const s of p.segs) art += `<path class="route${s.kind === 'line' && !s.valid ? ' bad' : ''}" d="${segsToD([s])}"/>`;
  art += courseArt(t) + line({ x: 2.6, y: 4 }, { x: 2.6, y: 7 }, 'dim', true) + line({ x: 2.6, y: 7 }, { x: 2.6, y: 4 }, 'dim', true);
  const txt =
    coneLabels(t, 0.3, -0.1) +
    text({ x: 2.8, y: 5.4 }, `3 ${S.u.m} < 2R = 4 ${S.u.m}`, { cls: 'note' }) +
    text({ x: 0, y: 10.4 }, tx('A left circle and a right circle this close\nhave no common straight line'), { anchor: 'middle', cls: 'note' });
  return doc({ minX: -4.8, maxX: 6.4, minY: -3.6, maxY: 11.4 }, geo(art) + txt, tx('No tangent between opposite turns'));
}

// --- Riding: speed map and charts -----------------------------------------------------

function gp8Fluid(): { t: Track; path: Path } {
  const t = FIGURES.gp8!;
  return { t, path: solveFluid(t, t.params.fluidity).path };
}

function speedMap(): string {
  const { t, path } = gp8Fluid();
  const sim = simulate(path, t.params.sim);
  let vmax = 0;
  for (const v of sim.v) vmax = Math.max(vmax, v);
  const off = segOffsets(path);
  // Runs of one (quantised) colour become one polyline, which keeps the file small.
  let art = '';
  let pts: Vec[] = [sampleAt(path, 0, off).p];
  let col = '';
  const flush = () => {
    if (pts.length > 1) art += `<polyline points="${pts.map((q) => `${+q.x.toFixed(2)},${+q.y.toFixed(2)}`).join(' ')}" stroke="${col}" stroke-width=".1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  };
  for (let i = 4; i < sim.s.length; i += 4) {
    const q = sampleAt(path, sim.s[i]!, off).p;
    const c = heatColor(Math.round((sim.v[i]! / vmax) * 30) / 30);
    if (c !== col && col) {
      flush();
      pts = [pts[pts.length - 1]!];
    }
    col = c;
    pts.push(q);
  }
  flush();
  art += courseArt(t);
  // Legend: gradient bar.
  const stops = [0, 0.25, 0.5, 0.75, 1].map((u) => `<stop offset="${u}" stop-color="${heatColor(u)}"/>`).join('');
  const legend =
    `<defs><linearGradient id="heat" x1="0" x2="1">${stops}</linearGradient></defs>` +
    `<rect x="-3" y="2.2" width="6" height="0.3" fill="url(#heat)"/>` +
    text({ x: -3, y: -2.95 }, tx('slow'), { cls: 'note' }) +
    text({ x: 3, y: -2.95 }, `${(vmax * 3.6).toFixed(0)} ${S.u.kmh}`, { anchor: 'end', cls: 'note' });
  return doc({ minX: -4.6, maxX: 5, minY: -3.6, maxY: 18.2 }, geo(art) + coneLabels(t) + legend, tx('Speed colours on GP-8'));
}

/** Two stacked single-series charts sharing the distance axis: speed and lean. */
function speedChart(): string {
  const { t, path } = gp8Fluid();
  const sim = simulate(path, t.params.sim);
  const W = 720;
  const L = 52;
  const R = 16;
  const plotW = W - L - R;
  const H1 = 150;
  const gap = 46;
  const top = 30;
  const xMax = Math.ceil(sim.length / 10) * 10;
  const X = (s: number) => L + (s / xMax) * plotW;
  const font = `font-family="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif"`;
  const ink = '#1d1d1f';
  const muted = '#868e96';

  const chart = (y0: number, title: string, vals: Float64Array, toY: (v: number) => number, yMin: number, yMax: number, ticks: number[], unit: string) => {
    const Y = (v: number) => y0 + H1 - ((v - yMin) / (yMax - yMin)) * H1;
    let s = `<text x="${L}" y="${y0 - 10}" ${font} font-size="13" font-weight="600" fill="${ink}">${esc(title)}</text>`;
    for (const tk of ticks) {
      s += `<line x1="${L}" x2="${L + plotW}" y1="${f(Y(tk))}" y2="${f(Y(tk))}" stroke="${tk === 0 ? '#adb5bd' : '#f1f3f5'}" stroke-width="1"/>`;
      s += `<text x="${L - 6}" y="${f(Y(tk) + 4)}" ${font} font-size="11" fill="${muted}" text-anchor="end">${tk}${unit}</text>`;
    }
    let d = '';
    for (let i = 0; i < vals.length; i += 3) d += `${i ? 'L' : 'M'}${X(sim.s[i]!).toFixed(1)} ${Y(toY(vals[i]!)).toFixed(1)}`;
    s += `<path d="${d}" fill="none" stroke="#e8590c" stroke-width="2" stroke-linejoin="round"/>`;
    return s;
  };

  const vMaxKmh = Math.ceil((Math.max(...sim.v) * 3.6) / 10) * 10;
  const leanMax = Math.ceil((Math.max(...sim.lean.map(Math.abs)) * 180) / Math.PI / 15) * 15;
  const vTicks = Array.from({ length: vMaxKmh / 10 + 1 }, (_, i) => i * 10);
  const lTicks = [-leanMax, -leanMax / 3 * 2, -leanMax / 3, 0, leanMax / 3, leanMax / 3 * 2, leanMax].filter((v) => Number.isInteger(v));
  let body = chart(top, tx('Speed'), sim.v, (v) => v * 3.6, 0, vMaxKmh, vTicks, '');
  const y2 = top + H1 + gap;
  body += chart(y2, tx('Lean (+ left, − right)'), sim.lean, (v) => (v * 180) / Math.PI, -leanMax, leanMax, lTicks, '°');
  // Shared x axis.
  const yAxis = y2 + H1;
  for (let s = 0; s <= xMax; s += 20) {
    body += `<text x="${f(X(s))}" y="${yAxis + 16}" ${font} font-size="11" fill="${muted}" text-anchor="middle">${s}</text>`;
  }
  body += `<text x="${L + plotW}" y="${yAxis + 32}" ${font} font-size="11" fill="${muted}" text-anchor="end">${esc(tx('distance along the route, m'))}</text>`;
  body += `<text x="${L - 6}" y="${top + 4}" ${font} font-size="11" fill="${muted}" text-anchor="end" dy="-14">${S.u.kmh}</text>`;
  const H = yAxis + 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"><title>${esc(tx('Speed and lean along GP-8 (club rider)'))}</title><rect width="${W}" height="${H}" fill="#fff"/>${body}</svg>\n`;
}

function printPage(): string {
  const { t, path } = gp8Fluid();
  const ctx = buildSheetContext(t, path, new Date('2026-01-01'));
  const pg = pages(ctx.panels, t.print ?? { showPivots: false });
  const first = pg.find((p) => p.kind === 'panels') ?? pg[0]!;
  const svg = renderToStaticMarkup(createElement(PageSvg, { ctx, page: first, pageNo: 1, pageCount: pg.length }));
  const { w, h } = ctx.spec;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg.replace(`width="${w}mm" height="${h}mm"`, `width="${Math.round(w * 2.6)}" height="${Math.round(h * 2.6)}"`)}\n`;
}

export function buildFigures(): Record<string, string> {
  return {
    'coords.svg': coords(),
    'gates.svg': gates(),
    'turn-dirs.svg': turnDirs(),
    'side-click.svg': sideClick(),
    'centre-modes.svg': centreModes(),
    'tangents.svg': tangents(),
    'fluidity.svg': fluidity(),
    'pivot.svg': pivot(),
    'no-tangent.svg': noTangent(),
    'speed-map.svg': speedMap(),
    'speed-chart.svg': speedChart(),
    'print-page.svg': printPage(),
  };
}
