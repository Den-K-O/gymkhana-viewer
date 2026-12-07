/**
 * A small Markdown parser for the user manual (docs/manual/MANUAL.md). It covers exactly
 * what the manual uses, in the GitHub dialect so the file reads the same on GitHub:
 * headings, paragraphs, flat lists, tables, block images, block quotes (shown as tips),
 * fenced code, rules; inline **bold**, *italic*, `code`, <kbd>keys</kbd> and [links](#x).
 */

export type Inline =
  | string
  | { t: 'b' | 'i' | 'kbd'; c: Inline[] }
  | { t: 'code'; text: string }
  | { t: 'a'; href: string; c: Inline[] }
  | { t: 'br' };

export type Block =
  | { t: 'h'; level: number; id: string; c: Inline[]; text: string }
  | { t: 'p'; c: Inline[] }
  | { t: 'ul' | 'ol'; items: Inline[][]; start: number }
  | { t: 'img'; src: string; alt: string; title?: string }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'code'; text: string }
  | { t: 'hr' };

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\*([^*\s](?:[^*]*[^*\s])?)\*|<kbd>(.*?)<\/kbd>|\[([^\]]+)\]\(([^)\s]+)\)|<br\s*\/?>/;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let rest = s;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) {
      out.push(rest);
      break;
    }
    if (m.index > 0) out.push(rest.slice(0, m.index));
    if (m[1] !== undefined) out.push({ t: 'code', text: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'b', c: parseInline(m[2]) });
    else if (m[3] !== undefined) out.push({ t: 'i', c: parseInline(m[3]) });
    else if (m[4] !== undefined) out.push({ t: 'kbd', c: parseInline(m[4]) });
    else if (m[5] !== undefined) out.push({ t: 'a', href: m[6]!, c: parseInline(m[5]) });
    else out.push({ t: 'br' });
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

/** Plain text of inline content (for heading ids and the contents list). */
export function inlineText(c: Inline[]): string {
  return c.map((x) => (typeof x === 'string' ? x : 'c' in x ? inlineText(x.c) : 'text' in x ? x.text : ' ')).join('');
}

/** GitHub's heading anchor: lower case, punctuation dropped, spaces to dashes. */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

const IMG = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;
const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => parseInline(c.trim().replace(/\\\|/g, '|')));

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  const used = new Map<string, number>();
  let i = 0;
  const isBlank = (l: string | undefined) => l === undefined || l.trim() === '';
  /** Lines that end a paragraph. */
  const startsBlock = (l: string) => /^(#{1,6}\s|```|>|\||---+\s*$)/.test(l) || IMG.test(l.trim()) || LIST.test(l);

  while (i < lines.length) {
    const line = lines[i]!;
    if (isBlank(line) || /^<!--.*-->$/.test(line.trim())) {
      i++;
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line);
    if (h) {
      const c = parseInline(h[2]!);
      const text = inlineText(c);
      let id = slug(text);
      const n = used.get(id) ?? 0;
      used.set(id, n + 1);
      if (n) id += `-${n}`;
      blocks.push({ t: 'h', level: h[1]!.length, id, c, text });
      i++;
      continue;
    }
    if (line.startsWith('```')) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.startsWith('```')) body.push(lines[i++]!);
      i++;
      blocks.push({ t: 'code', text: body.join('\n') });
      continue;
    }
    if (/^---+\s*$/.test(line)) {
      blocks.push({ t: 'hr' });
      i++;
      continue;
    }
    const img = IMG.exec(line.trim());
    if (img) {
      blocks.push({ t: 'img', alt: img[1]!, src: img[2]!, title: img[3] });
      i++;
      continue;
    }
    if (line.startsWith('>')) {
      const body: string[] = [];
      while (i < lines.length && lines[i]!.startsWith('>')) body.push(lines[i++]!.replace(/^>\s?/, ''));
      blocks.push({ t: 'quote', blocks: parseMarkdown(body.join('\n')) });
      continue;
    }
    if (line.startsWith('|') && /^\|?[\s:|-]+\|?$/.test(lines[i + 1] ?? '') && (lines[i + 1] ?? '').includes('-')) {
      const head = cells(line);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.startsWith('|')) rows.push(cells(lines[i++]!));
      blocks.push({ t: 'table', head, rows });
      continue;
    }
    const li = LIST.exec(line);
    if (li) {
      const ordered = /\d/.test(li[2]!);
      const items: string[] = [];
      while (i < lines.length) {
        const m = LIST.exec(lines[i]!);
        if (m && /\d/.test(m[2]!) === ordered) {
          items.push(m[3]!);
          i++;
        } else if (!isBlank(lines[i]) && /^\s{2,}\S/.test(lines[i]!) && items.length) {
          items[items.length - 1] += ` ${lines[i++]!.trim()}`;
        } else break;
      }
      blocks.push({ t: ordered ? 'ol' : 'ul', items: items.map(parseInline), start: ordered ? parseInt(li[2]!, 10) : 1 });
      continue;
    }
    const para: string[] = [line.trim()];
    i++;
    while (i < lines.length && !isBlank(lines[i]) && !startsBlock(lines[i]!)) para.push(lines[i++]!.trim());
    blocks.push({ t: 'p', c: parseInline(para.join(' ')) });
  }
  return blocks;
}

export interface TocEntry {
  id: string;
  text: string;
  level: number;
}

export const toc = (blocks: Block[], maxLevel = 3): TocEntry[] =>
  blocks.flatMap((b) => (b.t === 'h' && b.level >= 2 && b.level <= maxLevel ? [{ id: b.id, text: b.text, level: b.level }] : []));
