/**
 * The user manual, shown over the canvas. Its text is docs/manual/MANUAL.md, or MANUAL.uk.md
 * in Ukrainian (both also read on GitHub); images are the files next to it in docs/manual/img
 * (img/uk for the Ukrainian one).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import manualEn from '../../docs/manual/MANUAL.md?raw';
import manualUk from '../../docs/manual/MANUAL.uk.md?raw';
import { LANG, type Lang } from '../app/i18n';
import { useEditor, type Mode } from '../app/store';
import { S } from '../app/strings';
import { Markdown } from './MarkdownView';
import { parseMarkdown, toc } from './markdown';

const manual = LANG === 'uk' ? manualUk : manualEn;
const IMAGES = import.meta.glob('../../docs/manual/img/**/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const resolveImage = (src: string) => IMAGES[`../../docs/manual/${src.replace(/^\.\//, '')}`];

/** The section the manual opens at for each mode, by language (the headings' ids). */
export const MODE_SECTIONS: Record<Lang, Record<Mode, string>> = {
  en: { layout: 'layout-mode', route: 'route-mode', preview: 'preview-mode', print: 'print-mode' },
  uk: { layout: 'режим-траса', route: 'режим-маршрут', preview: 'режим-заїзд', print: 'режим-друк' },
};
const MODE_SECTION = MODE_SECTIONS[LANG];

/** Where the reader was, so reopening in the same mode returns there. */
const memory = { mode: null as Mode | null, scroll: 0 };

export default function HelpView() {
  const mode = useEditor((s) => s.mode);
  const blocks = useMemo(() => parseMarkdown(manual), []);
  const entries = useMemo(() => toc(blocks), [blocks]);
  const body = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState('');
  /** The section last jumped to: it stays current when the page cannot scroll it to the top. */
  const target = useRef('');
  const close = () => useEditor.getState().setHelp(false);

  const jump = (id: string, smooth = true) => {
    const el = body.current?.querySelector(`#${CSS.escape(id)}`);
    const box = body.current;
    if (!(el instanceof HTMLElement) || !box) return;
    target.current = id;
    setActive(id);
    box.scrollTo({ top: el.offsetTop - 12, behavior: smooth ? 'smooth' : 'auto' });
  };

  useLayoutEffect(() => {
    if (memory.mode === mode && body.current) body.current.scrollTop = memory.scroll;
    else jump(MODE_SECTION[mode], false);
    memory.mode = mode;
    body.current?.focus({ preventScroll: true });
    // Images load lazily and shift the layout; the first jump is good enough to land on.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll spy: the last heading above the top of the reading area is the current one.
  useEffect(() => {
    const box = body.current;
    if (!box) return;
    const onScroll = () => {
      memory.scroll = box.scrollTop;
      let cur = entries[0]?.id ?? '';
      for (const e of entries) {
        const el = box.querySelector(`#${CSS.escape(e.id)}`);
        if (el instanceof HTMLElement && el.offsetTop - 40 <= box.scrollTop) cur = e.id;
        else if (el) break;
      }
      // At the very end of the page a section jumped to may sit below the top; keep it.
      const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
      const t = target.current && box.querySelector(`#${CSS.escape(target.current)}`);
      if (atEnd && t instanceof HTMLElement && t.offsetTop >= box.scrollTop) cur = target.current;
      setActive(cur);
    };
    onScroll();
    box.addEventListener('scroll', onScroll, { passive: true });
    return () => box.removeEventListener('scroll', onScroll);
  }, [entries]);

  // The h2 that owns the active entry: its h3s are listed, the rest stay folded.
  const activeH2 = useMemo(() => {
    let h2 = '';
    for (const e of entries) {
      if (e.level === 2) h2 = e.id;
      if (e.id === active) return h2;
    }
    return '';
  }, [entries, active]);
  let currentH2 = '';

  return (
    <div className="help" role="dialog" aria-label={S.help.title}>
      <nav className="help-toc">
        <div className="help-head">
          <b>{S.help.title}</b>
          <button className="help-close" title={S.help.close} onClick={close}>
            ×
          </button>
        </div>
        <ol>
          {entries.map((e) => {
            if (e.level === 2) currentH2 = e.id;
            if (e.level > 2 && currentH2 !== activeH2) return null;
            return (
              <li key={e.id} className={`lvl${e.level}${e.id === active ? ' on' : ''}`}>
                <a
                  href={`#${e.id}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    jump(e.id);
                  }}
                >
                  {e.text}
                </a>
              </li>
            );
          })}
        </ol>
        <p className="muted small">{S.help.keys}</p>
      </nav>
      <div className="help-body" ref={body} tabIndex={-1}>
        <article className="manual">
          <Markdown blocks={blocks} resolveImage={resolveImage} onAnchor={(id) => jump(id)} />
        </article>
      </div>
    </div>
  );
}
