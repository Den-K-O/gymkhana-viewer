// Contact sheet of the manual's SVG figures, for eyeballing: node tools/manual/sheet.mjs out.png [chromePath]
import { readdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const dir = 'docs/manual/img';
const files = readdirSync(dir).filter((f) => f.endsWith('.svg') && (!process.argv[4] || f.includes(process.argv[4])));
const html = `<body style="margin:0;background:#ccc;display:flex;flex-wrap:wrap;gap:8px;padding:8px;align-items:flex-start">${files
  .map((f) => `<figure style="margin:0;background:#fff"><img src="data:image/svg+xml;base64,${readFileSync(`${dir}/${f}`).toString('base64')}"><figcaption style="font:12px sans-serif">${f}</figcaption></figure>`)
  .join('')}</body>`;
const browser = await chromium.launch({ executablePath: process.argv[3] ?? '/usr/bin/chromium-browser', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
await page.setContent(html);
await page.screenshot({ path: process.argv[2], fullPage: true });
await browser.close();
