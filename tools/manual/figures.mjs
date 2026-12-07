// Writes the manual's diagrams to docs/manual/img/ (see figures.tsx), and the Ukrainian ones
// to docs/manual/img/uk/. Usage: npm run manual:figures
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

for (const [lang, out] of [
  ['en', 'docs/manual/img'],
  ['uk', 'docs/manual/img/uk'],
]) {
  // The app's language is fixed when src/app/i18n.ts loads, so each language gets its own
  // module graph (a fresh Vite server).
  globalThis.GYMKHANA_LANG = lang;
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  try {
    const { buildFigures } = await server.ssrLoadModule('/tools/manual/figures.tsx');
    mkdirSync(out, { recursive: true });
    for (const [name, svg] of Object.entries(buildFigures())) {
      writeFileSync(`${out}/${name}`, svg);
      console.log(`${out}/${name}  ${(svg.length / 1024).toFixed(1)} kB`);
    }
  } finally {
    await server.close();
  }
}
