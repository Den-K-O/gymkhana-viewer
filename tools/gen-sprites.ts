/**
 * Sprite generator (SPEC §6.3): a top-down generic motorcycle with rider, one frame per
 * lean angle, written as an SVG symbol sheet.
 *
 *   node tools/gen-sprites.ts      (Node ≥ 22.18 runs TypeScript directly)
 *
 * The bike is a stack of flat 2D layers, each at a nominal height h. Leaning by θ rotates
 * the bike about its ground contact line, so a layer point (x, y, h) is seen from above at
 * (x, y·cosθ + h·sinθ): higher layers shift further to the inside and every layer gets
 * narrower. Tyres are vertical discs, so their outline widens as they lean. Rider posture
 * (hanging off, knee out, bars turned) adds to it. Offline 2D projection only.
 *
 * Frame contract (keep it if the art is replaced by hand): ids bike-R50 … bike-0 … bike-L50
 * in 10° steps, L = leaning left; units are metres; x forward, y to the rider's left;
 * origin at the middle of the wheelbase on the ground; total length about 2.1 m.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type P = [number, number];
const DEG = Math.PI / 180;
export const FRAME_ANGLES = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50];
export const frameId = (deg: number) => (deg === 0 ? 'bike-0' : `bike-${deg > 0 ? 'L' : 'R'}${Math.abs(deg)}`);

const COLORS = {
  tyre: '#1f1f1f',
  engine: '#495057',
  chrome: '#adb5bd',
  dark: '#212529',
  accent: '#e8590c',
  jacket: '#1864ab',
  jacketDark: '#0b3d6e',
  helmet: '#f8f9fa',
  visor: '#343a40',
};

const f = (n: number) => +n.toFixed(4);
const rot = ([x, y]: P, c: P, a: number): P => {
  const dx = x - c[0];
  const dy = y - c[1];
  return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)];
};
const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 24): P[] =>
  Array.from({ length: n }, (_, i) => [cx + rx * Math.cos((i / n) * 2 * Math.PI), cy + ry * Math.sin((i / n) * 2 * Math.PI)] as P);
const roundRect = (x0: number, x1: number, hw: number, r: number): P[] => {
  const pts: P[] = [];
  const corners: [number, number, number][] = [
    [x1 - r, hw - r, 0],
    [x0 + r, hw - r, 90],
    [x0 + r, -hw + r, 180],
    [x1 - r, -hw + r, 270],
  ];
  for (const [cx, cy, a0] of corners) for (let k = 0; k <= 4; k++) pts.push([cx + r * Math.cos((a0 + k * 22.5) * DEG), cy + r * Math.sin((a0 + k * 22.5) * DEG)]);
  return pts;
};
/** Quad of width w along the segment a→b (limbs). */
const limb = (a: P, b: P, w: number): P[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (w / 2);
  const ny = (dx / l) * (w / 2);
  return [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
  ];
};

function frame(deg: number): string {
  const th = deg * DEG;
  const sgn = Math.sign(deg);
  const k = Math.min(1, Math.abs(deg) / 30); // posture blend: 0 upright … 1 fully committed
  const proj = (pts: P[], h: number): P[] => pts.map(([x, y]) => [x, y * Math.cos(th) + h * Math.sin(th)]);
  const poly = (pts: P[], fill: string, extra = '') =>
    `<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${fill}"${extra}/>`;
  const out: string[] = [];

  // Tyres: vertical discs of radius r and width w; outline = extremes of the projected disc.
  const steer = th * 0.35; // bars turn into the lean
  const tyre = (xc: number, r: number, w: number, steerA: number) => {
    const top: P[] = [];
    const bot: P[] = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const dx = -r + (2 * r * i) / n;
      const dh = Math.sqrt(Math.max(0, r * r - dx * dx));
      const ys = [-w / 2, w / 2].flatMap((y) => [r - dh, r + dh].map((h) => y * Math.cos(th) + h * Math.sin(th)));
      top.push([xc + dx, Math.max(...ys)]);
      bot.push([xc + dx, Math.min(...ys)]);
    }
    const pts = [...top, ...bot.reverse()].map((p) => rot(p, [xc, 0], steerA));
    out.push(poly(pts, COLORS.tyre));
  };
  tyre(-0.7, 0.3, 0.19, 0);
  tyre(0.7, 0.3, 0.12, steer);

  out.push(poly(proj(roundRect(-0.55, 0.38, 0.16, 0.06), 0.4), COLORS.engine));
  out.push(poly(proj(roundRect(-0.7, -0.2, 0.04, 0.03).map(([x, y]) => [x, y - 0.17] as P), 0.45), COLORS.chrome)); // exhaust, right side
  out.push(poly(proj(roundRect(0.45, 0.63, 0.09, 0.03), 0.85), COLORS.dark)); // headstock / headlight
  out.push(poly(proj(roundRect(-0.58, -0.02, 0.12, 0.05), 0.82), COLORS.dark)); // seat
  out.push(
    poly(
      proj(
        [
          [-0.5, 0.1],
          [-0.92, 0.04],
          [-0.92, -0.04],
          [-0.5, -0.1],
        ],
        0.85,
      ),
      COLORS.accent,
    ),
  ); // tail
  out.push(poly(proj(ellipse(0.2, 0, 0.25, 0.17), 0.9), COLORS.accent)); // tank

  // Rider. Hang off: hips and torso move to the inside; inside knee out; head leads.
  const hang = 0.1 * sgn * k;
  const hip: P = [-0.22, hang];
  const kneeL: P = [0.18, 0.24 + (sgn > 0 ? 0.14 * k : 0)];
  const kneeR: P = [0.18, -0.24 - (sgn < 0 ? 0.14 * k : 0)];
  const bar = (side: 1 | -1): P => rot([0.56, 0.36 * side], [0.62, 0], steer);
  out.push(poly(proj(limb([hip[0], hip[1] + 0.14], kneeL, 0.13), 0.9), COLORS.jacketDark));
  out.push(poly(proj(limb([hip[0], hip[1] - 0.14], kneeR, 0.13), 0.9), COLORS.jacketDark));
  // handlebar
  out.push(poly(proj(limb(bar(-1), bar(1), 0.035), 1.0), COLORS.dark));
  for (const s of [1, -1] as const) out.push(poly(proj(limb(bar(s), rot([0.56, 0.42 * s], [0.62, 0], steer), 0.05), 1.0), COLORS.tyre));
  // torso and arms
  const chest: P = [-0.1, hang * 1.4];
  out.push(poly(proj(ellipse(chest[0], chest[1], 0.21, 0.2), 1.25), COLORS.jacket));
  for (const s of [1, -1] as const) {
    const shoulder: P = [0.0, chest[1] + 0.18 * s];
    out.push(poly(proj(limb(shoulder, bar(s), 0.09), 1.2), COLORS.jacket));
  }
  // helmet with visor towards the front
  const head: P = [0.1, hang * 2];
  out.push(poly(proj(ellipse(head[0], head[1], 0.15, 0.13), 1.5), COLORS.helmet, ` stroke="${COLORS.dark}" stroke-width="0.015"`));
  out.push(poly(proj(ellipse(head[0] + 0.09, head[1], 0.05, 0.09, 16), 1.52), COLORS.visor));
  return `<g id="${frameId(deg)}">${out.join('')}</g>`;
}

export function sheet(): string {
  const frames = FRAME_ANGLES.map(frame).join('\n    ');
  // Standalone preview: one row of frames (y flipped so the bike's left is up).
  const preview = FRAME_ANGLES.map((d, i) => `<use href="#${frameId(d)}" transform="matrix(0 -1 -1 0 ${-13.75 + i * 2.5} 0)"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-15 -1.5 30 3">
  <!-- Generated by tools/gen-sprites.ts. Frame contract: see that file. -->
  <defs>
    ${frames}
  </defs>
  ${preview}
</svg>
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/assets/sprites/bike.svg');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, sheet());
  console.log(`wrote ${out}`);
}
