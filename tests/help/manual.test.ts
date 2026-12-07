import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODE_SECTION } from '../../src/help/HelpView';
import { parseInline, parseMarkdown, slug, toc, type Block } from '../../src/help/markdown';

describe('markdown parser', () => {
  it('parses inline marks', () => {
    expect(parseInline('a **b** *c* `d` <kbd>Ctrl</kbd> [e](#f)')).toEqual([
      'a ',
      { t: 'b', c: ['b'] },
      ' ',
      { t: 'i', c: ['c'] },
      ' ',
      { t: 'code', text: 'd' },
      ' ',
      { t: 'kbd', c: ['Ctrl'] },
      ' ',
      { t: 'a', href: '#f', c: ['e'] },
    ]);
    expect(parseInline('**<kbd>X</kbd> flip**')).toEqual([{ t: 'b', c: [{ t: 'kbd', c: ['X'] }, ' flip'] }]);
    // A lone asterisk or "2 * 3" is not emphasis.
    expect(parseInline('2 * 3 * 4')).toEqual(['2 * 3 * 4']);
  });

  it('makes GitHub-style heading ids', () => {
    expect(slug('Turn centre: graze or on the cone')).toBe('turn-centre-graze-or-on-the-cone');
    expect(slug('Files, saving and examples')).toBe('files-saving-and-examples');
    expect(slug('Turn radius R')).toBe('turn-radius-r');
  });

  it('parses blocks', () => {
    const md = [
      '# Title',
      '',
      'One line',
      'continues.',
      '',
      '- a',
      '- b',
      '  more b',
      '',
      '1. one',
      '2. two',
      '',
      '![Alt](img/x.svg "Cap")',
      '',
      '| A | B |',
      '|---|---|',
      '| 1 | 2 |',
      '',
      '> **Tip** text',
      '',
      '## Title',
    ].join('\n');
    const b = parseMarkdown(md);
    expect(b.map((x) => x.t)).toEqual(['h', 'p', 'ul', 'ol', 'img', 'table', 'quote', 'h']);
    expect(b[1]).toEqual({ t: 'p', c: ['One line continues.'] });
    expect((b[2] as Extract<Block, { t: 'ul' | 'ol' }>).items[1]).toEqual(['b more b']);
    expect(b[4]).toEqual({ t: 'img', src: 'img/x.svg', alt: 'Alt', title: 'Cap' });
    expect((b[5] as Extract<Block, { t: 'table' }>).rows).toEqual([[['1'], ['2']]]);
    // Duplicate headings get numbered ids, as on GitHub.
    expect((b[7] as Extract<Block, { t: 'h' }>).id).toBe('title-1');
  });
});

describe('the user manual', () => {
  const src = readFileSync('docs/manual/MANUAL.md', 'utf8');
  const blocks = parseMarkdown(src);
  const ids = new Set(blocks.flatMap((b) => (b.t === 'h' ? [b.id] : [])));

  it('has a section for every mode', () => {
    for (const id of Object.values(MODE_SECTION)) expect(ids, id).toContain(id);
  });

  it('has no broken in-page links', () => {
    const links = [...src.matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1]!);
    expect(links.length).toBeGreaterThan(5);
    for (const l of links) expect(ids, `#${l}`).toContain(l);
  });

  it('has every image it refers to, and a description for each', () => {
    const imgs = blocks.filter((b): b is Extract<Block, { t: 'img' }> => b.t === 'img');
    expect(imgs.length).toBeGreaterThan(10);
    for (const im of imgs) {
      expect(existsSync(`docs/manual/${im.src}`), im.src).toBe(true);
      expect(im.alt.length, im.src).toBeGreaterThan(10);
    }
  });

  it('lists its sections for the contents', () => {
    const t = toc(blocks);
    expect(t.filter((e) => e.level === 2).length).toBeGreaterThan(8);
  });
});
