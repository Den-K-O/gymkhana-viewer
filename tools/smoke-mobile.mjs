// Browser smoke test for small screens and touch: bottom sheet, canvas toolbar, pinch,
// touch aiming in Route mode; plus the collapsible side panel on a desktop window.
// Usage: npm run build && npx vite preview --port 4173 &  node tools/smoke-mobile.mjs [url] [chromePath]
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:4173/';
const exe = process.argv[3] ?? process.env.CHROME ?? '/usr/bin/chromium-browser';
const shots = process.env.SHOTS ?? '.shots';

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} ${m.location().url}`));
page.on('dialog', (d) => d.accept());

let failed = 0;
const eventually = async (fn, ms = 2000) => {
  for (let i = 0; i < ms / 50; i++) {
    if (await fn()) return true;
    await page.waitForTimeout(50);
  }
  return false;
};
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`);
  if (!ok) failed++;
};

// Raw touch input through the DevTools protocol (Playwright only offers taps).
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
/** One finger from a through the points of `path`, lifted at the last. */
async function swipe(path) {
  await touch('touchStart', [path[0]]);
  for (const p of path.slice(1)) {
    await touch('touchMove', [p]);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(50);
  await touch('touchEnd', []);
}
/** The sheet has this height class and has finished its 0.2 s transition. */
const sheetIs = async (name) => {
  const ok = await eventually(async () => new RegExp(`\\bsheet-${name}\\b`).test(await page.locator('.app').getAttribute('class')));
  await page.waitForTimeout(300);
  return ok;
};
const steps = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);

await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.reload();

const app = page.locator('.app');
check('small screen gets the mobile layout', /\bmobile\b/.test(await app.getAttribute('class')));
check('the sheet starts peeking', /\bsheet-peek\b/.test(await app.getAttribute('class')));
const stage = await page.locator('.stage').boundingBox();
check('the canvas fills the width', stage.width === 390 && stage.height > 600, `${stage.width}×${stage.height}`);
check('mode tabs visible in the peeking sheet', await page.locator('.tabs button', { hasText: 'Route' }).isVisible());
const tb = await page.locator('.canvas-toolbar button').first().boundingBox();
check('toolbar buttons are finger-sized', tb.width >= 44 && tb.height >= 44, `${tb.width}×${tb.height}`);
await page.screenshot({ path: `${shots}/mobile-layout.png` });

// ---- Bottom sheet ----
const handle = page.locator('.sheet-handle');
await handle.tap();
check('tapping the handle opens the sheet to half', await sheetIs('half'));
const hb = await handle.boundingBox();
await swipe(steps([hb.x + hb.width / 2, hb.y + 10], [hb.x + hb.width / 2, hb.y - 150]));
check('swiping up opens it fully', await sheetIs('full'));
const hb2 = await handle.boundingBox();
await swipe(steps([hb2.x + hb2.width / 2, hb2.y + 10], [hb2.x + hb2.width / 2, hb2.y + 200]));
check('swiping down goes back to half', await sheetIs('half'));
await page.screenshot({ path: `${shots}/mobile-sheet-half.png` });

// ---- Layout: tap, pinch, toolbar undo ----
const courseCones = () => page.locator('svg.viewport circle.cone:not(.gate-cone)').count();
await page.getByRole('button', { name: 'New' }).tap();
check('New clears cones', (await courseCones()) === 0);
await handle.tap();
check('tap on the handle closes the sheet', await sheetIs('peek'));

const svg = await page.locator('svg.viewport').boundingBox();
const cx = svg.x + svg.width / 2;
const cy = svg.y + svg.height / 2;
await page.touchscreen.tap(cx, cy - 60);
await page.touchscreen.tap(cx + 30, cy - 200);
check('taps add cones', await eventually(async () => (await courseCones()) === 2));

const zoom = async () => parseFloat(await page.locator('.statusbar .sb-zoom').textContent());
const z0 = await zoom();
await touch('touchStart', [[cx - 40, cy + 100], [cx + 40, cy + 100]]);
for (let i = 1; i <= 10; i++) {
  await touch('touchMove', [[cx - 40 - i * 8, cy + 100], [cx + 40 + i * 8, cy + 100]]);
  await page.waitForTimeout(16);
}
await touch('touchEnd', []);
const z1 = await zoom();
check('pinching out zooms in', z1 > z0 * 1.6, `${z0} → ${z1}`);
check('a pinch adds no cone', (await courseCones()) === 2);
await page.getByRole('button', { name: 'Fit the track (F)' }).tap();
check('Fit button changes the zoom', await eventually(async () => (await zoom()) !== z1));

await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).tap();
check('toolbar Undo removes the last cone', await eventually(async () => (await courseCones()) === 1));
await page.getByRole('button', { name: 'Redo (Ctrl+Shift+Z)' }).tap();
check('toolbar Redo brings it back', await eventually(async () => (await courseCones()) === 2));

// ---- Route: aim with one finger, lift to add ----
await page.locator('.tabs button', { hasText: 'Route' }).tap();
const turns = () => page.locator('.turn-list li:not(.route-end)').count();
const coneAt = async (i) => {
  const b = await page.locator('svg.viewport circle.cone:not(.gate-cone)').nth(i).boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const [ax, ay] = await coneAt(0);
await touch('touchStart', [[ax - 30, ay]]);
await touch('touchMove', [[ax - 25, ay + 2]]);
check('touch shows the candidate turn', await eventually(async () => (await page.locator('.ghost').count()) > 0));
check('status bar says lift to add', (await page.locator('.statusbar .hint').textContent()).startsWith('Lift:'));
await page.screenshot({ path: `${shots}/mobile-route-aim.png` });
await touch('touchEnd', []);
check('lifting adds the turn', await eventually(async () => (await turns()) === 1));
check('the candidate goes away', (await page.locator('.ghost').count()) === 0);

// Lifting over the toolbar cancels.
const [bx, by] = await coneAt(1);
const hint = async () => (await page.locator('.statusbar .hint').textContent()).split(' · ')[0];
const undoBtn = await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).boundingBox();
await touch('touchStart', [[bx + 30, by]]);
await touch('touchMove', [[bx + 28, by + 2]]);
await page.waitForTimeout(50);
const plain = await hint();
for (const q of steps([bx + 28, by + 2], [undoBtn.x + 20, undoBtn.y + 20])) await touch('touchMove', [q]);
await touch('touchEnd', []);
await page.waitForTimeout(200);
check('lifting over the toolbar cancels', (await turns()) === 1, plain);

// Flip-side button: the next turn goes round the other way.
const flipBtn = page.getByRole('button', { name: 'Next turn on the other side (Tab)' });
await flipBtn.tap();
check('flip-side button is on', (await flipBtn.getAttribute('aria-pressed')) === 'true');
await touch('touchStart', [[bx + 30, by]]);
await touch('touchMove', [[bx + 28, by + 2]]);
await page.waitForTimeout(50);
const flipped = await hint();
await touch('touchEnd', []);
check('the candidate is on the other side', flipped !== plain && flipped.startsWith('Lift: B'), `${plain} / ${flipped}`);
check('the flipped turn is added', await eventually(async () => (await turns()) === 2));
check('flip-side resets after the turn', (await flipBtn.getAttribute('aria-pressed')) === 'false');

// Two fingers pan in Route mode without adding turns.
await touch('touchStart', [[cx - 50, cy + 150], [cx + 50, cy + 150]]);
for (let i = 1; i <= 6; i++) await touch('touchMove', [[cx - 50, cy + 150 - i * 10], [cx + 50, cy + 150 - i * 10]]);
await touch('touchEnd', []);
await page.waitForTimeout(150);
check('two-finger pan adds no turn', (await turns()) === 2);

await page.getByRole('button', { name: 'Remove the last turn (Backspace)' }).tap();
check('toolbar removes the last turn', await eventually(async () => (await turns()) === 1));

// ---- Preview: Play on the canvas ----
await page.getByRole('button', { name: 'Remove the last turn (Backspace)' }).tap();
await page.locator('.sheet-handle').tap();
await sheetIs('half');
await page.locator('select.examples').selectOption({ index: 1 });
await page.locator('.sheet-handle').tap();
await sheetIs('peek');
await page.locator('.tabs button', { hasText: 'Preview' }).tap();
const play = page.getByRole('button', { name: 'Play / pause (Space)' });
check('Play button on the canvas', await eventually(() => play.isVisible()));
await play.tap();
await page.waitForTimeout(700);
const t = parseFloat((await page.locator('.hud b').first().textContent()) ?? '0');
check('Play runs the preview', t > 0.2, `t=${t}`);
await play.tap();
const hud = await page.locator('.hud').boundingBox();
check('HUD is a strip at the bottom', hud.width > 300 && hud.y > 500, `${Math.round(hud.width)} wide at y ${Math.round(hud.y)}`);
await page.screenshot({ path: `${shots}/mobile-preview.png` });

// ---- Manual covers the screen ----
await page.locator('.help-btn').tap();
check('manual opens full-screen', await eventually(async () => {
  const b = await page.locator('.help').boundingBox();
  return b && b.width === 390 && b.height === 844;
}, 5000));
check('manual has the touch section', await eventually(async () => (await page.locator('#touch-screens').count()) === 1, 5000));
await page.locator('.help-close').tap();

check('no page errors (mobile)', errors.length === 0, errors.join(' | '));
await ctx.close();

// ---- Desktop: collapsible side panel ----
const desk = await browser.newPage({ viewport: { width: 1400, height: 900 }, locale: 'en-US' });
desk.on('pageerror', (e) => errors.push(String(e)));
await desk.goto(url);
await desk.evaluate(() => localStorage.clear());
await desk.reload();
const width = async () => (await desk.locator('svg.viewport').boundingBox()).width;
const w0 = await width();
check('desktop keeps the side panel', !/\bmobile\b/.test(await desk.locator('.app').getAttribute('class')));
check('desktop shows the toolbar', await desk.locator('.canvas-toolbar').isVisible());
await desk.getByRole('button', { name: 'Hide the panel' }).click();
check('« hides the panel and widens the canvas', await eventually(async () => (await width()) > w0 + 200));
await desk.reload();
check('the choice survives a reload', await desk.getByRole('button', { name: 'Show the panel' }).isVisible());
await desk.screenshot({ path: `${shots}/desktop-collapsed.png` });
await desk.getByRole('button', { name: 'Show the panel' }).click();
check('» brings it back', await eventually(async () => Math.abs((await width()) - w0) < 2));

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
