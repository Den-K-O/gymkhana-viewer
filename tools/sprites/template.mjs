// Templates for making bike sprite sheets with an image model (see sprites/README.md):
//   sprites/template.png  the layout to give the model (4:3): magenta background, guides, pose silhouettes
//   sprites/guides.png    the same guides on transparency, as a GIMP layer over a finished sheet
// Usage: node tools/sprites/template.mjs [chromePath]
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { BODY_PX, CELL, COLS, FRAMES, KEY, ROWS, SHEET_H, SHEET_W, TEMPLATE_CELL_H } from './contract.mjs';

const exe = process.argv[2] ?? process.env.CHROME ?? '/usr/bin/chromium-browser';
// Pose silhouettes: the 3D reference bike (node tools/gen-sprites.ts writes it).
const defs = /<defs>([\s\S]*)<\/defs>/.exec(readFileSync('sprites/reference/bike-3d.svg', 'utf8'))[1];
const { lengthM } = JSON.parse(readFileSync('src/assets/bikes/classic/bike.json', 'utf8'));
const s = BODY_PX / lengthM; // px per metre for the reference silhouettes

function cellGuides(i, { labels, colour, cellH }) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const x0 = col * CELL;
  const y0 = row * cellH;
  const cx = x0 + CELL / 2;
  const cy = y0 + cellH / 2;
  const top = cy - BODY_PX / 2;
  const bot = cy + BODY_PX / 2;
  const deg = FRAMES[i];
  return `
    <rect x="${x0 + 0.5}" y="${y0 + 0.5}" width="${CELL - 1}" height="${cellH - 1}" fill="none" stroke="${colour}" stroke-opacity=".7"/>
    <line x1="${cx}" y1="${y0 + 8}" x2="${cx}" y2="${y0 + cellH - 8}" stroke="${colour}" stroke-opacity=".45" stroke-dasharray="6 6"/>
    <line x1="${x0 + 8}" y1="${cy}" x2="${x0 + CELL - 8}" y2="${cy}" stroke="${colour}" stroke-opacity=".3" stroke-dasharray="6 6"/>
    <line x1="${cx - 90}" y1="${top}" x2="${cx + 90}" y2="${top}" stroke="${colour}" stroke-opacity=".7"/>
    <line x1="${cx - 90}" y1="${bot}" x2="${cx + 90}" y2="${bot}" stroke="${colour}" stroke-opacity=".7"/>
    ${labels ? `<text x="${x0 + 12}" y="${y0 + cellH - 14}" fill="${colour}" fill-opacity=".85" font-size="15" font-family="sans-serif">${deg === 0 ? '0° upright' : `${deg}° lean left`}</text>` : ''}`;
}

function silhouette(i, cellH) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const cx = col * CELL + CELL / 2;
  const cy = row * cellH + cellH / 2;
  const deg = FRAMES[i];
  const id = deg === 0 ? 'bike-0' : `bike-L${deg}`;
  // Sprite frame: x forward, y to the rider's left (y up) → image: nose up, rider's left = image left.
  return `<use href="#${id}" transform="matrix(0 ${-s} ${-s} 0 ${cx} ${cy})"/>`;
}

const all = FRAMES.map((_, i) => i);
const TH = TEMPLATE_CELL_H * ROWS;
const templateSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}" height="${TH}" viewBox="0 0 ${SHEET_W} ${TH}">
  <defs>${defs}</defs>
  <style>.ref { filter: grayscale(1) brightness(2.6) contrast(.55); }</style>
  <rect width="${SHEET_W}" height="${TH}" fill="${KEY}"/>
  <g class="ref" opacity=".8">${all.map((i) => silhouette(i, TEMPLATE_CELL_H)).join('')}</g>
  ${all.map((i) => cellGuides(i, { labels: true, colour: '#fff', cellH: TEMPLATE_CELL_H })).join('')}
</svg>`;
const guidesSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}" height="${SHEET_H}" viewBox="0 0 ${SHEET_W} ${SHEET_H}">
  ${all.map((i) => cellGuides(i, { labels: true, colour: '#00b4d8', cellH: CELL })).join('')}
</svg>`;

mkdirSync('sprites', { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: SHEET_W, height: Math.max(SHEET_H, TH) } });
for (const [name, svg, transparent, h] of [
  ['sprites/template.png', templateSvg, false, TH],
  ['sprites/guides.png', guidesSvg, true, SHEET_H],
]) {
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.screenshot({ path: name, omitBackground: transparent, clip: { x: 0, y: 0, width: SHEET_W, height: h } });
  console.log(name);
}
await browser.close();
void ROWS;
