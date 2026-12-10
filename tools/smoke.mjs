// Browser smoke test for the editor: drives real pointer and keyboard input.
// Usage: npm run build && npx vite preview --port 4173 &  node tools/smoke.mjs [url] [chromePath]
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:4173/';
const exe = process.argv[3] ?? process.env.CHROME ?? '/usr/bin/chromium-browser';
const shots = process.env.SHOTS ?? '.shots';

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'], downloadsPath: `${process.cwd()}/${shots}/dl` });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, locale: 'en-US' });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} ${m.location().url}`));
page.on('dialog', (d) => d.accept());

let failed = 0;
/** Poll until fn() is truthy (UI updates land after effects), up to `ms` (default 2 s). */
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

await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.reload();

const courseCones = () => page.locator('svg.viewport circle.cone:not(.gate-cone)').count();
const field = (label) => page.locator('.numfield', { hasText: new RegExp(`^${label}`) }).locator('input');

check('loads GP-8 by default', (await courseCones()) === 2);

await page.getByRole('button', { name: 'New' }).click();
check('New clears cones', (await courseCones()) === 0);

const svg = page.locator('svg.viewport');
const box = (await svg.boundingBox());
const cx = box.x + box.width / 2;
const cy = box.y + box.height / 2;

// Add three cones by clicking empty space above the start gate.
await page.mouse.click(cx, cy - 100);
await page.mouse.click(cx + 60, cy - 200);
await page.mouse.click(cx - 60, cy - 300);
check('clicks add cones', (await courseCones()) === 3);
check('last cone selected and labelled C', (await page.locator('.editor input').first().inputValue()) === 'C');
const y0 = Number(await field('y').inputValue());
check('cone y snapped to 0.5 m', Math.abs(y0 * 2 - Math.round(y0 * 2)) < 1e-9, `y=${y0}`);

// Type coordinates.
await field('x').fill('1.25');
await field('x').press('Enter');
await field('y').fill('12');
await field('y').press('Enter');
const sel = page.locator('svg.viewport circle.cone.selected');
check('typed coordinates move the cone', (await field('x').inputValue()) === '1.25' && (await field('y').inputValue()) === '12');

// Drag the selected cone and undo it in one step.
const sb = await sel.boundingBox();
const before = await field('y').inputValue();
await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
await page.mouse.down();
for (let i = 1; i <= 10; i++) await page.mouse.move(sb.x + sb.width / 2 + i * 5, sb.y + sb.height / 2 + i * 8);
await page.mouse.up();
const after = await field('y').inputValue();
check('drag moves the cone', after !== before, `${before} → ${after}`);
await page.keyboard.press('Control+z');
check('one undo reverts the whole drag', await eventually(async () => (await field('y').inputValue()) === before));

// Relative placement.
await page.locator('.field', { hasText: 'Relative to' }).locator('select').selectOption({ label: 'A' });
await field('Δy').fill('7');
await field('Δy').press('Enter');
await page.waitForTimeout(600); // autosave debounce
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gymkhana.track.v1') ?? 'null'));
const A = saved?.cones.find((c) => c.label === 'A');
const C = saved?.cones.find((c) => c.label === 'C');
check('Δy places relative to A and autosaves', !!A && !!C && Math.abs(C.y - A.y - 7) < 1e-9);

// Delete with the keyboard.
await page.mouse.click(box.x + 5, box.y + 5); // empty click adds a cone; remove it again
check('cone count 4 after one more click', (await courseCones()) === 4);
await page.keyboard.press('Delete');
check('Delete removes the selected cone', (await courseCones()) === 3);

// Finish gate.
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Place finish gate' }).click();
await page.mouse.click(cx + 200, cy - 250);
check('finish gate placed and selected', (await page.locator('g.gate.finish.selected').count()) === 1);
await page.screenshot({ path: `${shots}/smoke-finish.png` });

// Rotate the finish via the numeric field, then remove it.
await field('Rotation').fill('180');
await field('Rotation').press('Enter');
check('rotation field commits', (await field('Rotation').inputValue()) === '180' || (await field('Rotation').inputValue()) === '-180');
await page.getByRole('button', { name: 'Remove finish gate' }).click();
check('finish removed', (await page.locator('g.gate.finish').count()) === 0);

// Reload restores the autosaved track.
await page.waitForTimeout(600);
await page.reload();
check('reload restores the track', (await courseCones()) === 3);

// Examples.
await page.locator('select.examples').selectOption({ label: 'Shiso GP' }).catch(() => page.locator('select.examples').selectOption({ index: 5 }));
check('example loads', (await courseCones()) > 3);
await page.screenshot({ path: `${shots}/smoke-example.png` });

// ---- Route mode (M3) ----
await page.locator('select.examples').selectOption({ label: 'Rotation GP' });
await page.keyboard.press('2');
check('route mode tab active', (await page.locator('.tabs button.on').innerText()) === 'Route');
const coneBox = async (i) => {
  const b = await page.locator('svg.viewport circle.cone:not(.gate-cone)').nth(i).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const turnLabels = () => page.locator('.turn-list li:not(.route-end) .label').allInnerTexts();
const cA = await coneBox(0);
const cB = await coneBox(1);
await page.mouse.move(cA.x + 30, cA.y);
check('hover shows a ghost', (await page.locator('g.ghost').count()) === 1);
check('status bar names the candidate', (await page.locator('.statusbar .hint').innerText()).includes('A L'));
await page.keyboard.press('Tab');
check('Tab flips the candidate', (await page.locator('.statusbar .hint').innerText()).includes('A R'));
await page.keyboard.press('Tab');
await page.mouse.click(cA.x + 30, cA.y);
await page.mouse.click(cB.x - 30, cB.y);
check('two clicks build A L, B R', JSON.stringify(await turnLabels()) === JSON.stringify(['A L', 'B R']));
await page.mouse.click(cB.x + 30, cB.y);
check('a quick or off-cone second click does not add a lap', JSON.stringify(await turnLabels()) === JSON.stringify(['A L', 'B R']), JSON.stringify(await turnLabels()));
await page.waitForTimeout(600);
await page.mouse.click(cB.x + 4, cB.y);
check('clicking on the same cone adds a lap', JSON.stringify(await turnLabels()) === JSON.stringify(['A L', 'B R ×2']));
await page.keyboard.press('Control+z');
// Heading back down from B, the rider's right is screen-left: pass A on the right → L.
await page.mouse.click(cA.x - 30, cA.y);
check('route A L, B R, A L', JSON.stringify(await turnLabels()) === JSON.stringify(['A L', 'B R', 'A L']));
await page.keyboard.press('Backspace');
check('Backspace removes the last turn', (await turnLabels()).length === 2);

// Select a turn from the list, flip it, set laps.
await page.locator('.turn-list li', { hasText: 'B R' }).click();
check('turn editor opens', (await page.locator('.editor h3').innerText()).startsWith('Turn 2'));
await page.keyboard.press('x');
check('X flips the selected turn', JSON.stringify(await turnLabels()) === JSON.stringify(['A L', 'B L']));
await field('Laps').fill('3');
await field('Laps').press('Enter');
check('laps field', JSON.stringify(await turnLabels()) === JSON.stringify(['A L', 'B L ×3']));
await page.keyboard.press('Escape');

// Ctrl+click on an arc selects its turn.
const arcPt = await page.evaluate(() => {
  const el = document.querySelector('svg.viewport path.route');
  const len = el.getTotalLength();
  const p = el.getPointAtLength(len * 0.5);
  const m = el.getScreenCTM();
  return { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f };
});
await page.keyboard.down('Control');
await page.mouse.click(arcPt.x, arcPt.y);
await page.keyboard.up('Control');
check('Ctrl+click on the path selects a turn', (await page.locator('.turn-list li.on').count()) === 1);
await page.keyboard.press('Escape');

// Pivot via the tool button, then Alt+click.
await page.getByRole('button', { name: /Pivot/ }).click();
const pivY = (cA.y + cB.y) / 2;
await page.mouse.move(cA.x - 120, pivY);
const hintDir = async () => /P\d+ ([LR])/.exec(await page.locator('.statusbar .hint').innerText())?.[1];
const natural = await hintDir();
await page.keyboard.press('Tab');
await page.mouse.move(cA.x - 150, pivY + 25); // a few grid steps away
check('Tab flip of a new pivot holds while it moves', !!natural && (await hintDir()) !== natural, `${natural} -> ${await hintDir()}`);
await page.keyboard.press('Tab');
await page.mouse.click(cA.x - 120, pivY);
check('pivot tool adds a pivot turn', (await turnLabels()).at(-1)?.startsWith('P1'));
await page.keyboard.down('Alt');
await page.mouse.click(cA.x + 120, (cA.y + cB.y) / 2);
await page.keyboard.up('Alt');
check('Alt+click adds another pivot', (await turnLabels()).at(-1)?.startsWith('P2'));
check('pivots drawn', (await page.locator('g.pivot').count()) === 2);
await page.screenshot({ path: `${shots}/smoke-route.png` });

// Insert before turn 2.
await page.locator('.turn-list li', { hasText: 'B L' }).click();
await page.getByRole('button', { name: 'Insert before' }).click();
await page.keyboard.down('Alt');
await page.mouse.click(cA.x + 150, cA.y - 40);
await page.keyboard.up('Alt');
const afterIns = await turnLabels();
check('insert before turn 2', afterIns[1]?.startsWith('P3') && afterIns[2] === 'B L ×3', afterIns.join(', '));
await page.keyboard.press('Escape');

// ---- Fluid line (M4b) ----
await page.locator('select.examples').selectOption({ label: 'GP-8' });
await page.keyboard.press('1');
const fluidSlider = page.locator('.field', { hasText: 'Fluidity' }).locator('input[type=range]');
const arcCount = () => page.evaluate(() => (document.querySelector('.committed .route')?.getAttribute('d') ?? '').split('A').length - 1);
const panelText = () => page.locator('aside.panel').innerText();
check('fluid line solved in the worker', await eventually(async () => (await panelText()).includes('Fluid line ready'), 15000));
const fluidArcs = await arcCount();
check('fluid line is drawn (many short arcs)', fluidArcs > 50, `${fluidArcs} arcs`);
await fluidSlider.fill('0');
check('fluidity 0 shows the geometric line', await eventually(async () => (await arcCount()) < 50), `${await arcCount()} arcs`);
await fluidSlider.fill('0.5');
check('returning to 0.5 is served from the cache', await eventually(async () => (await panelText()).includes('cached')));
await fluidSlider.blur(); // shortcuts are ignored while an input has focus
await page.keyboard.press('2');
check('route mode shows the fluid line as an underlay', (await page.locator('.underlay .route').count()) === 1);
await page.screenshot({ path: `${shots}/smoke-fluid-route.png` });
await page.keyboard.press('Escape');

// ---- Preview mode (M4) ----
await page.keyboard.press('3');
check('preview tab active', (await page.locator('.tabs button.on').innerText()) === 'Preview');
check('HUD and bike shown', (await page.locator('.hud').count()) === 1 && (await page.locator('g.bike').count()) === 1);
const hudTime = async () => Number((await page.locator('.hud b').first().innerText()).split('/')[0]);
await page.keyboard.press('Space');
await page.waitForTimeout(800);
const t1 = await hudTime();
check('Space plays: time advances', t1 > 0.3, `t=${t1}`);
await page.keyboard.press('Space');
const t2 = await hudTime();
await page.waitForTimeout(300);
check('Space pauses', (await hudTime()) === t2);
await page.locator('.scrubber').fill('9');
check('scrubber seeks', Math.abs((await hudTime()) - 9) < 0.05);
const frames = new Set();
for (const t of [5, 7, 9, 11, 13]) {
  await page.locator('.scrubber').fill(String(t));
  frames.add(await page.locator('g.bike').getAttribute('data-frame'));
}
check('bike frame leans in turns', [...frames].some((f) => !f.endsWith('bike-0')) && frames.size > 1, [...frames].join(' '));
// Bike selector: the classic sheet comes first; every sheet renders as an image.
const bikeOptions = await page.locator('select.bike-select option').evaluateAll((os) => os.map((o) => o.value));
check('bike selector offers the classic bike first', bikeOptions[0] === 'classic', bikeOptions.join(','));
const bikeHref = () => page.locator('image.bike-png').getAttribute('href');
const classicHref = await bikeHref();
check('PNG bike renders', (await page.locator('image.bike-png').count()) === 1 && !!classicHref);
if (bikeOptions.length > 1) {
  await page.locator('select.bike-select').selectOption(bikeOptions[1]);
  check('bike selector swaps the sheet', await eventually(async () => (await bikeHref()) !== classicHref));
  await page.locator('select.bike-select').selectOption('classic');
}
await page.getByLabel('Speed colours').check();
check('heatmap drawn', (await page.locator('.heatmap line').count()) > 100);
await page.screenshot({ path: `${shots}/smoke-preview.png` });
await page.getByLabel('Follow').check();
await page.locator('.scrubber').fill('14');
await page.waitForTimeout(100);
// The bike's origin on screen (the cell's bounding box would include the whole sheet image).
const bikeX = await page.locator('g.bike').evaluate((g) => g.parentElement.getScreenCTM().e);
const vb = await svg.boundingBox();
check('follow centres the bike', Math.abs(bikeX - (vb.x + vb.width / 2)) < 40, `${bikeX} vs ${vb.x + vb.width / 2}`);
await page.getByLabel('Follow').uncheck();
await page.locator('.field', { hasText: 'Preset' }).locator('select').selectOption('elite');
await page.waitForTimeout(100);
const total = Number((await page.locator('.hud b').first().innerText()).split('/')[1].replace('s', ''));
check('elite preset gives a shorter run', total < 36, `${total} s`);

// ---- Print mode (M5) ----
await page.locator('.tabs button', { hasText: 'Print' }).click();
check('print tab active', (await page.locator('.tabs button.on').innerText()) === 'Print');
const sheets = () => page.locator('.print-sheet').count();
check('print pages rendered', (await sheets()) >= 1, `${await sheets()} pages`);
const panelItems = () => page.locator('.panel-list li').count();
const autoPanels = await panelItems();
check('route split into panels', autoPanels >= 2, `${autoPanels} panels`);
await page.screenshot({ path: `${shots}/smoke-print.png` });
// Clicking an inner break dot adds a manual break.
const innerDot = page.locator('.break-marker[fill="#fff"]').first();
await innerDot.dispatchEvent('click');
check('clicking a dot adds a break', await eventually(async () => (await panelItems()) === autoPanels + 1), `${await panelItems()} panels`);
check('manual mode offers "Back to automatic"', (await page.getByRole('button', { name: 'Back to automatic' }).count()) === 1);
await page.getByRole('button', { name: 'Back to automatic' }).click();
check('automatic split restored', await eventually(async () => (await panelItems()) === autoPanels));
await page.getByLabel('Setup sheet first').check();
check('setup sheet adds a page', await eventually(async () => (await page.locator('.print-sheet').first().innerText()).includes('Setup sheet')));
const [svgDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'SVG' }).click()]);
check('SVG download', svgDl.suggestedFilename().endsWith('.svg'), svgDl.suggestedFilename());
await svgDl.saveAs(`${shots}/smoke-print.svg`);
const [pngDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'PNG strip' }).click()]);
check('PNG strip download', pngDl.suggestedFilename().endsWith('-panels.png'), pngDl.suggestedFilename());
await pngDl.saveAs(`${shots}/smoke-strip.png`);
await page.emulateMedia({ media: 'print' });
check('print media hides the sidebar', !(await page.locator('aside.panel').isVisible()));
await page.emulateMedia({ media: 'screen' });

// ---- Help: the user manual over the canvas ----
await page.locator('.tabs button', { hasText: 'Route' }).click();
await page.locator('svg.viewport').click({ position: { x: 5, y: 5 }, modifiers: ['Control'] });
await page.keyboard.press('?');
check('? opens the manual', await eventually(async () => (await page.locator('.help').count()) === 1, 5000));
check('manual opens at the Route section', await eventually(async () => (await page.locator('.help-toc li.on').innerText().catch(() => '')) === 'Route mode'));
check('manual figures load', await eventually(() => page.evaluate(() => [...document.querySelectorAll('.help .manual img')].some((img) => img.complete && img.naturalWidth > 0)), 5000));
const turnsBefore = await page.locator('.turn-list li:not(.route-end)').count();
await page.keyboard.press('Backspace');
check('app keys are ignored while the manual is open', (await page.locator('.turn-list li:not(.route-end)').count()) === turnsBefore);
await page.locator('.help-toc a', { hasText: 'Keyboard and mouse reference' }).click();
const headingTop = () => page.evaluate(() => document.getElementById('keyboard-and-mouse-reference').getBoundingClientRect().top);
check('contents link scrolls to its section', await eventually(async () => (await headingTop()) < 80, 4000), `top ${await headingTop()}`);
check('contents marks it current', await eventually(async () => (await page.locator('.help-toc li.on').innerText()) === 'Keyboard and mouse reference'));
await page.screenshot({ path: `${shots}/smoke-help.png` });
await page.keyboard.press('Escape');
check('Esc closes the manual', await eventually(async () => (await page.locator('.help').count()) === 0));
await page.locator('.help-btn').click();
check('the ? button opens it', await eventually(async () => (await page.locator('.help').count()) === 1));
await page.keyboard.press('F1');
check('F1 closes it', await eventually(async () => (await page.locator('.help').count()) === 0));

// ---- Language: Ukrainian UI and manual, then back ----
const trackName = await page.getByLabel('Track name').inputValue();
await Promise.all([page.waitForEvent('load'), page.locator('.lang-select').selectOption('uk')]);
check('Ukrainian UI after switching', await eventually(async () => (await page.locator('.tabs button').first().innerText()) === 'Траса', 5000));
check('the track survives the switch', (await page.getByLabel('Назва траси').inputValue()) === trackName, trackName);
await page.keyboard.press('F1');
check('Ukrainian manual', await eventually(async () => (await page.locator('.help .manual h1').first().innerText().catch(() => '')).startsWith('Конструктор'), 5000));
check('its section for the mode is current', await eventually(async () => (await page.locator('.help-toc li.on').innerText().catch(() => '')) === 'Режим «Траса»'));
check(
  'Ukrainian figures load',
  await eventually(
    () => page.evaluate(() => [...document.querySelectorAll('.help .manual img')].some((img) => /[а-яієї]/i.test(img.alt) && img.complete && img.naturalWidth > 0)),
    5000,
  ),
);
await page.screenshot({ path: `${shots}/smoke-help-uk.png` });
await page.keyboard.press('Escape');
await Promise.all([page.waitForEvent('load'), page.locator('.lang-select').selectOption('en')]);
check('back to English', await eventually(async () => (await page.locator('.tabs button').first().innerText()) === 'Layout', 5000));

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
