// Screenshots for the user manual (docs/manual/img/*.png), taken from the running app.
// Usage: npm run build && npx vite preview --port 4173 &  node tools/manual/shots.mjs [url] [chromePath]
// UI_LANG=uk takes them in Ukrainian, into docs/manual/img/uk/ (for MANUAL.uk.md).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:4173/';
const exe = process.argv[3] ?? process.env.CHROME ?? '/usr/bin/chromium-browser';
const lang = process.env.UI_LANG === 'uk' ? 'uk' : 'en';
const out = lang === 'uk' ? 'docs/manual/img/uk' : 'docs/manual/img';
/** UI text the script looks for (src/app/strings.*.ts). */
const T = {
  en: { riding: 'Riding', solving: 'Solving the fluid line' },
  uk: { riding: 'Їзда', solving: 'Розрахунок плавної лінії' },
}[lang];
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('dialog', (d) => d.accept());
page.on('pageerror', (e) => {
  console.error(e);
  process.exitCode = 1;
});

await page.goto(url);
await page.evaluate((l) => {
  localStorage.clear();
  localStorage.setItem('gymkhana.lang', l);
}, lang);
await page.reload();
await page.waitForSelector('svg.viewport');

const load = async (label) => {
  await page.locator('select.examples').selectOption({ label });
  await page.waitForTimeout(150);
};
const TABS = ['Layout', 'Route', 'Preview', 'Print'];
const tab = async (name) => {
  await page.locator('.tabs button').nth(TABS.indexOf(name)).click();
  await page.waitForTimeout(150);
};
/** Wait until the fluid line is ready (or there is none to solve). */
const fluidSettled = () => page.waitForFunction((t) => !document.body.innerText.includes(t), T.solving, { timeout: 15000 });
const coneAt = async (i) => {
  const b = await page.locator('svg.viewport circle.cone:not(.gate-cone)').nth(i).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Numbered badges over the page. Each spot: [selector, number, where]. */
async function callouts(spots) {
  await page.evaluate((spots) => {
    for (const [sel, n, where] of spots) {
      const el = document.querySelector(sel);
      if (!el) throw new Error(`callout target not found: ${sel}`);
      const r = el.getBoundingClientRect();
      const pos = {
        right: [r.right - 14, r.top + 4],
        left: [r.left - 26, r.top + r.height / 2 - 11],
        inside: [r.left + 24, r.top + 24],
        above: [r.left + 6, r.top - 26],
        below: [r.left + r.width / 2 - 11, r.bottom + 4],
      }[where];
      const b = document.createElement('div');
      b.className = 'manual-callout';
      b.textContent = String(n);
      Object.assign(b.style, {
        position: 'fixed',
        left: `${pos[0]}px`,
        top: `${pos[1]}px`,
        width: '22px',
        height: '22px',
        borderRadius: '50%',
        background: '#1c7ed6',
        color: '#fff',
        font: '700 13px/22px system-ui, sans-serif',
        textAlign: 'center',
        boxShadow: '0 0 0 2px #fff, 0 1px 4px rgba(0,0,0,.35)',
        zIndex: 1000,
        pointerEvents: 'none',
      });
      document.body.appendChild(b);
    }
  }, spots);
}
const clearCallouts = () => page.evaluate(() => document.querySelectorAll('.manual-callout').forEach((e) => e.remove()));
const shot = async (name) => {
  await page.mouse.move(1, 1);
  await page.screenshot({ path: `${out}/${name}` });
  console.log(`${out}/${name}`);
};

// ---- Overview: GP-8 in Layout mode, parts numbered (taller, so the Issues panel shows) ----
await page.setViewportSize({ width: 1280, height: 940 });
await load('GP-8');
await fluidSettled();
await page.keyboard.press('f');
const sections = page.locator('aside.panel > section.section');
await sections.nth(0).evaluate((e) => e.setAttribute('data-shot', 'file'));
await sections.nth(1).evaluate((e) => e.setAttribute('data-shot', 'mode'));
await page.locator('aside.panel > section.section', { has: page.locator('h2', { hasText: T.riding }) }).evaluate((e) => e.setAttribute('data-shot', 'riding'));
await sections.last().evaluate((e) => e.setAttribute('data-shot', 'issues'));
await callouts([
  ['.tabs', 1, 'right'],
  ['[data-shot=file]', 2, 'right'],
  ['[data-shot=mode]', 3, 'right'],
  ['[data-shot=riding]', 4, 'right'],
  ['[data-shot=issues]', 5, 'right'],
  ['svg.viewport', 6, 'inside'],
  ['.statusbar', 7, 'above'],
  ['.help-btn', 8, 'below'],
]);
await shot('overview.png');
await clearCallouts();
await page.setViewportSize({ width: 1280, height: 800 });

// ---- Layout: the start gate selected (rotate handle showing) ----
const gate = await page.locator('svg.viewport .gate.start polygon').boundingBox();
await page.mouse.click(gate.x + gate.width / 2, gate.y + gate.height / 2);
await page.waitForTimeout(100);
await shot('layout.png');
await page.keyboard.press('Escape');

// ---- Route: a slalom being built, ghost of the next turn ----
await load('Shiso GP');
await tab('Route');
// Fluidity 0: no faint fluid line under the ghost, so the picture stays simple.
await page.locator('aside.panel > section.section', { has: page.locator('h2', { hasText: T.riding }) }).locator('input[type=range]').nth(2).fill('0');
await page.keyboard.press('f');
await page.waitForTimeout(100);
const [a, b, c] = [await coneAt(0), await coneAt(1), await coneAt(2)];
await page.mouse.click(a.x + 22, a.y);
await page.waitForTimeout(600);
await page.mouse.click(b.x - 22, b.y);
await page.waitForTimeout(600);
await page.mouse.click(c.x + 22, c.y);
await page.waitForTimeout(600);
const d = await coneAt(3);
await page.mouse.move(d.x - 30, d.y + 6, { steps: 4 });
await page.waitForSelector('g.ghost');
await page.screenshot({ path: `${out}/route.png` });
console.log(`${out}/route.png`);

// ---- Preview: GP-8 mid-run with the trail ----
await load('GP-8');
await tab('Preview');
await fluidSettled();
await page.keyboard.press('f');
await page.locator('.scrubber').fill('10.4');
await page.waitForTimeout(150);
await shot('preview.png');

// ---- Print ----
await tab('Print');
await page.waitForSelector('.print-view svg');
await page.waitForTimeout(300);
await shot('print.png');

// ---- Not for the manual: the manual itself, for checking ----
if (process.env.HELP_SHOT) {
  await tab('Route');
  await page.keyboard.press('?');
  await page.waitForSelector('.help .manual img');
  await page.waitForTimeout(500);
  await page.screenshot({ path: process.env.HELP_SHOT });
}

await browser.close();
