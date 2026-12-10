/** Renders parsed Markdown (see markdown.ts) as React elements. */
import type { ReactNode } from 'react';
import type { Block, Inline } from './markdown';

export interface RenderOpts {
  /** Image src as written in the Markdown → URL to load. */
  resolveImage: (src: string) => string | undefined;
  /** Called for in-document links (#id). */
  onAnchor: (id: string) => void;
}

function inline(c: Inline[], o: RenderOpts): ReactNode[] {
  return c.map((x, k) => {
    if (typeof x === 'string') return x;
    switch (x.t) {
      case 'b':
        return <strong key={k}>{inline(x.c, o)}</strong>;
      case 'i':
        return <em key={k}>{inline(x.c, o)}</em>;
      case 'kbd':
        return <kbd key={k}>{inline(x.c, o)}</kbd>;
      case 'code':
        return <code key={k}>{x.text}</code>;
      case 'br':
        return <br key={k} />;
      case 'a':
        if (x.href.startsWith('#')) {
          const id = x.href.slice(1);
          return (
            <a
              key={k}
              href={x.href}
              onClick={(e) => {
                e.preventDefault();
                o.onAnchor(id);
              }}
            >
              {inline(x.c, o)}
            </a>
          );
        }
        return (
          <a key={k} href={x.href} target="_blank" rel="noreferrer">
            {inline(x.c, o)}
          </a>
        );
    }
  });
}

function block(b: Block, k: number, o: RenderOpts): ReactNode {
  switch (b.t) {
    case 'h': {
      const H = `h${Math.min(6, b.level)}` as 'h1';
      return (
        <H key={k} id={b.id}>
          {inline(b.c, o)}
        </H>
      );
    }
    case 'p':
      return <p key={k}>{inline(b.c, o)}</p>;
    case 'ul':
      return (
        <ul key={k}>
          {b.items.map((it, j) => (
            <li key={j}>{inline(it, o)}</li>
          ))}
        </ul>
      );
    case 'ol':
      return (
        <ol key={k} start={b.start}>
          {b.items.map((it, j) => (
            <li key={j}>{inline(it, o)}</li>
          ))}
        </ol>
      );
    case 'img':
      return (
        <figure key={k}>
          <img src={o.resolveImage(b.src) ?? b.src} alt={b.alt} />
          {b.title && <figcaption>{b.title}</figcaption>}
        </figure>
      );
    case 'table':
      return (
        <div key={k} className="table-wrap">
          <table>
            <thead>
              <tr>
                {b.head.map((c, j) => (
                  <th key={j}>{inline(c, o)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, j) => (
                <tr key={j}>
                  {r.map((c, m) => (
                    <td key={m}>{inline(c, o)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'quote':
      return (
        <aside key={k} className="tip">
          {b.blocks.map((x, j) => block(x, j, o))}
        </aside>
      );
    case 'code':
      return (
        <pre key={k}>
          <code>{b.text}</code>
        </pre>
      );
    case 'hr':
      return <hr key={k} />;
  }
}

export function Markdown({ blocks, ...o }: { blocks: Block[] } & RenderOpts) {
  return <>{blocks.map((b, k) => block(b, k, o))}</>;
}
