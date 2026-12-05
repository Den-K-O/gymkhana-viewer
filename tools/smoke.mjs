// Browser smoke test for the editor: drives real pointer and keyboard input.
// Usage: npm run build && npx vite preview --port 4173 &  node tools/smoke.mjs [url] [chromePath]
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:4173/';
const exe = process.argv[3] ?? process.env.CHROME ?? '/usr/bin/chromium-browser';
const shots = process.env.SHOTS ?? '.shots';

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} ${m.location().url}`));
page.on('dialog', (d) => d.accept());

let failed = 0;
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
check('one undo reverts the whole drag', (await field('y').inputValue()) === before);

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

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
