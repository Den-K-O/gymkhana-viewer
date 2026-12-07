// Turn an image-model sprite sheet (made from sprites/template.png) into an app bike:
//   src/assets/bikes/<id>/sheet.png   transparent sheet in the contract format (contract.mjs)
//   src/assets/bikes/<id>/bike.json   name and length
//   sprites/out/<id>-check.png        the result over a checkerboard with the guides, to review
//
// Usage: node tools/sprites/import.mjs <image> --id supermoto --name "Supermoto"
//          [--length 2.1] [--key auto|#ff00ff] [--tolerance 70,150] [--align tyres|bbox|cell]
//          [--chrome /path/to/chromium]
//
// Steps per cell: key out the background (or use the image's own transparency), drop specks,
// clean colour fringes, then scale the bike to BODY_PX long and centre it: lengthwise on its
// bounding box, sideways on its tyres (shifted inward by r·sin(lean), as a leaned tyre's ends
// are), unless --align says otherwise. A sheet finished by hand in GIMP can go straight to
// src/assets/bikes/<id>/ instead, or through here with --align cell to be checked.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import * as C from './contract.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    id: { type: 'string' },
    name: { type: 'string' },
    length: { type: 'string', default: '2.05' },
    key: { type: 'string', default: 'auto' },
    tolerance: { type: 'string', default: '70,150' },
    align: { type: 'string', default: 'tyres' },
    chrome: { type: 'string', default: process.env.CHROME ?? '/usr/bin/chromium-browser' },
  },
});
const input = positionals[0];
if (!input || !values.id || !/^[a-z0-9-]+$/.test(values.id)) {
  console.error('Usage: node tools/sprites/import.mjs <image> --id <lowercase-id> [--name "Shown name"] [--length 2.05] [--key auto|#rrggbb] [--align tyres|bbox|cell]');
  process.exit(2);
}
if (!['tyres', 'bbox', 'cell'].includes(values.align)) throw new Error(`--align must be tyres, bbox or cell`);
const lengthM = Number(values.length);
const [t0, t1] = values.tolerance.split(',').map(Number);
const ext = input.toLowerCase().endsWith('.jpg') || input.toLowerCase().endsWith('.jpeg') ? 'jpeg' : input.toLowerCase().endsWith('.webp') ? 'webp' : 'png';
const dataUrl = `data:image/${ext};base64,${readFileSync(input).toString('base64')}`;

const browser = await chromium.launch({ executablePath: values.chrome, args: ['--no-sandbox'] });
const page = await browser.newPage();
const result = await page.evaluate(process_, { dataUrl, C: { ...C }, key: values.key, t0, t1, align: values.align, lengthM });
await browser.close();

const id = values.id;
const dir = `src/assets/bikes/${id}`;
mkdirSync(dir, { recursive: true });
mkdirSync('sprites/out', { recursive: true });
const png = (u) => Buffer.from(u.split(',')[1], 'base64');
writeFileSync(`${dir}/sheet.png`, png(result.sheet));
writeFileSync(`${dir}/bike.json`, JSON.stringify({ name: values.name ?? id, lengthM }, null, 2) + '\n');
writeFileSync(`sprites/out/${id}-check.png`, png(result.check));
console.log(`input ${result.width}×${result.height}, background ${result.mode}`);
for (const r of result.cells) console.log(`  ${String(r.deg).padStart(2)}°  ${r.note}`);
console.log(`wrote ${dir}/sheet.png, ${dir}/bike.json, sprites/out/${id}-check.png`);

/** Runs in the browser page: all pixel work on canvases. */
async function process_({ dataUrl, C, key, t0, t1, align, lengthM }) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const src = document.createElement('canvas');
  src.width = W;
  src.height = H;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0);
  const all = sctx.getImageData(0, 0, W, H).data;

  // Background: transparency if the border is transparent, else a key colour.
  const ring = [];
  for (let x = 0; x < W; x += 3) for (const y of [1, H - 2]) ring.push((y * W + x) * 4);
  for (let y = 0; y < H; y += 3) for (const x of [1, W - 2]) ring.push((y * W + x) * 4);
  const median = (ch) => ring.map((i) => all[i + ch]).sort((a, b) => a - b)[ring.length >> 1];
  const transparent = median(3) < 128;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const K = key === 'auto' ? [median(0), median(1), median(2)] : hex(key);

  const out = document.createElement('canvas');
  out.width = C.SHEET_W;
  out.height = C.SHEET_H;
  const octx = out.getContext('2d');
  octx.imageSmoothingQuality = 'high';
  const cells = [];
  const pxPerM = C.BODY_PX / lengthM;

  C.FRAMES.forEach((deg, i) => {
    const col = i % C.COLS;
    const row = Math.floor(i / C.COLS);
    const cw = W / C.COLS;
    const ch = H / C.ROWS;
    // Inset a little so cell borders copied from the template are left out.
    const inset = Math.round(Math.min(cw, ch) * 0.012);
    const x0 = Math.round(col * cw) + inset;
    const y0 = Math.round(row * ch) + inset;
    const w = Math.round(cw) - 2 * inset;
    const h = Math.round(ch) - 2 * inset;
    const id = sctx.getImageData(x0, y0, w, h);
    const d = id.data;
    const n = w * h;
    const alpha = new Float32Array(n);
    for (let p = 0; p < n; p++) {
      const j = p * 4;
      if (transparent) alpha[p] = d[j + 3] / 255;
      else {
        const dist = Math.hypot(d[j] - K[0], d[j + 1] - K[1], d[j + 2] - K[2]);
        alpha[p] = Math.max(0, Math.min(1, (dist - t0) / (t1 - t0)));
      }
    }
    // Connected parts (alpha ≥ 0.5, 8-neighbour); keep those at least 3% of the largest.
    const label = new Int32Array(n).fill(-1);
    const sizes = [];
    const stack = new Int32Array(n);
    for (let p = 0; p < n; p++) {
      if (alpha[p] < 0.5 || label[p] >= 0) continue;
      const L = sizes.length;
      let top = 0;
      let size = 0;
      stack[top++] = p;
      label[p] = L;
      while (top) {
        const q = stack[--top];
        size++;
        const qx = q % w;
        const qy = (q - qx) / w;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = qx + dx;
            const ny = qy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const r = ny * w + nx;
            if (alpha[r] >= 0.5 && label[r] < 0) {
              label[r] = L;
              stack[top++] = r;
            }
          }
      }
      sizes.push(size);
    }
    const biggest = Math.max(0, ...sizes);
    const keep = sizes.map((s) => s >= biggest * 0.03);
    const dropped = keep.filter((k) => !k).length;
    // Kept mask grown by 2 px, so soft edges around kept parts survive and stray haze does not.
    const near = new Uint8Array(n);
    for (let p = 0; p < n; p++) {
      if (label[p] < 0 || !keep[label[p]]) continue;
      const px = p % w;
      const py = (p - px) / w;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) near[ny * w + nx] = 1;
        }
    }
    // Despill: near the edge, take the key's hue out of pixels that picked it up (JPEG fringes).
    const km = (K[0] + K[1] + K[2]) / 3;
    const kc = [K[0] - km, K[1] - km, K[2] - km];
    const kk = kc[0] ** 2 + kc[1] ** 2 + kc[2] ** 2;
    const edge = (p) => {
      const px = p % w;
      const py = (p - px) / w;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && alpha[ny * w + nx] < 0.99) return true;
        }
      return false;
    };
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let p = 0; p < n; p++) {
      const a = near[p] ? alpha[p] : 0;
      const j = p * 4;
      if (!transparent && a > 0 && a < 1) {
        // Remove the background's tint from edge pixels: observed = a·colour + (1 − a)·key.
        for (let c = 0; c < 3; c++) d[j + c] = Math.max(0, Math.min(255, (d[j + c] - (1 - a) * K[c]) / a));
      }
      if (!transparent && a > 0 && kk > 0 && edge(p)) {
        const pm = (d[j] + d[j + 1] + d[j + 2]) / 3;
        const s = ((d[j] - pm) * kc[0] + (d[j + 1] - pm) * kc[1] + (d[j + 2] - pm) * kc[2]) / kk;
        if (s > 0) for (let c = 0; c < 3; c++) d[j + c] = Math.max(0, Math.min(255, d[j + c] - s * kc[c]));
      }
      d[j + 3] = Math.round(a * 255);
      if (a >= 0.5) {
        const px = p % w;
        const py = (p - px) / w;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    if (maxX < 0) {
      cells.push({ deg, note: 'EMPTY: nothing found in this cell' });
      return;
    }
    const cell = document.createElement('canvas');
    cell.width = w;
    cell.height = h;
    cell.getContext('2d').putImageData(id, 0, 0);

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    // Sideways anchor: mean x of the bike's two ends (the tyres), alpha-weighted.
    const band = Math.max(2, Math.round(bh * 0.07));
    let sx = 0;
    let sa = 0;
    for (const [ya, yb] of [
      [minY, minY + band],
      [maxY - band, maxY],
    ])
      for (let y = ya; y <= yb; y++)
        for (let x = minX; x <= maxX; x++) {
          const a = d[(y * w + x) * 4 + 3] / 255;
          sx += a * x;
          sa += a;
        }
    const tyreX = sa ? sx / sa : (minX + maxX) / 2;

    const scale = align === 'cell' ? C.CELL / Math.max(w + 2 * inset, h + 2 * inset) : C.BODY_PX / bh;
    const cx = col * C.CELL + C.CELL / 2;
    const cy = row * C.CELL + C.CELL / 2;
    const inward = C.TYRE_R_M * Math.sin((deg * Math.PI) / 180) * pxPerM; // towards image left
    let dx;
    let dy;
    if (align === 'cell') {
      dx = col * C.CELL + inset * scale;
      dy = row * C.CELL + inset * scale;
    } else {
      const ax = align === 'bbox' ? (minX + maxX) / 2 : tyreX;
      const targetX = align === 'bbox' ? cx : cx - inward;
      dx = targetX - ax * scale;
      dy = cy - ((minY + maxY) / 2) * scale;
    }
    octx.save();
    octx.beginPath();
    octx.rect(col * C.CELL, row * C.CELL, C.CELL, C.CELL);
    octx.clip();
    octx.drawImage(cell, dx, dy, w * scale, h * scale);
    octx.restore();

    const warn = [];
    if (minX === 0 || minY === 0 || maxX === w - 1 || maxY === h - 1) warn.push('touches the cell edge (cut off, or a guide line kept?)');
    if (bw > bh) warn.push('wider than long: is the bike pointing up?');
    if (bh < h * 0.4) warn.push('small in its cell');
    cells.push({
      deg,
      note: `${bw}×${bh} px, scale ${scale.toFixed(2)}, ${dropped} speck${dropped === 1 ? '' : 's'} removed${warn.length ? ' · WARN ' + warn.join('; ') : ''}`,
    });
  });

  // Review image: checkerboard, the sheet, the guides.
  const chk = document.createElement('canvas');
  chk.width = C.SHEET_W;
  chk.height = C.SHEET_H;
  const k = chk.getContext('2d');
  for (let y = 0; y < C.SHEET_H; y += 16) for (let x = 0; x < C.SHEET_W; x += 16) {
    k.fillStyle = ((x + y) / 16) % 2 ? '#d0d0d0' : '#f4f4f4';
    k.fillRect(x, y, 16, 16);
  }
  k.drawImage(out, 0, 0);
  k.strokeStyle = 'rgba(0,150,200,.8)';
  k.setLineDash([6, 6]);
  C.FRAMES.forEach((deg, i) => {
    const x0 = (i % C.COLS) * C.CELL;
    const y0 = Math.floor(i / C.COLS) * C.CELL;
    const cx = x0 + C.CELL / 2;
    const cy = y0 + C.CELL / 2;
    k.strokeRect(x0 + 0.5, y0 + 0.5, C.CELL - 1, C.CELL - 1);
    k.beginPath();
    k.moveTo(cx, y0);
    k.lineTo(cx, y0 + C.CELL);
    k.moveTo(cx - 90, cy - C.BODY_PX / 2);
    k.lineTo(cx + 90, cy - C.BODY_PX / 2);
    k.moveTo(cx - 90, cy + C.BODY_PX / 2);
    k.lineTo(cx + 90, cy + C.BODY_PX / 2);
    k.stroke();
    k.fillStyle = '#333';
    k.font = '15px sans-serif';
    k.fillText(`${deg}°`, x0 + 10, y0 + C.CELL - 12);
  });

  return { sheet: out.toDataURL('image/png'), check: chk.toDataURL('image/png'), cells, width: W, height: H, mode: transparent ? 'transparent' : `key rgb(${K.join(',')})` };
}
