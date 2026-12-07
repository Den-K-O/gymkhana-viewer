// Writes the manual's diagrams to docs/manual/img/ (see figures.tsx). Usage: npm run manual:figures
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const out = 'docs/manual/img';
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
