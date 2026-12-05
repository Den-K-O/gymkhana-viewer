/** Downloads: SVG of all pages, PNG strip of all panels, PNG per panel (SPEC §7.3). */
import { createElement, type ReactElement } from 'react';
import { PageSvg, StripSvg, type SheetContext } from './PrintSheets';
import type { Page } from './layout';

const PX_PER_MM = 6; // ≈ 150 dpi

async function markup(el: ReactElement): Promise<string> {
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(el);
}

export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function svgToPng(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise<void>((ok, fail) => {
      img.onload = () => ok();
      img.onerror = () => fail(new Error('Could not render the SVG'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('PNG encoding failed'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** All pages stacked vertically in one SVG file (mm units). */
export async function pagesSvg(ctx: SheetContext, pages: Page[]): Promise<string> {
  const { w, h } = ctx.spec;
  const inner = await Promise.all(pages.map((page, i) => markup(createElement(PageSvg, { ctx, page, pageNo: i + 1, pageCount: pages.length }))));
  const gap = 5;
  const H = pages.length * h + (pages.length - 1) * gap;
  const body = inner.map((s, i) => s.replace('<svg ', `<svg x="0" y="${i * (h + gap)}" `)).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${H}mm" viewBox="0 0 ${w} ${H}">${body}</svg>`;
}

export async function stripPng(ctx: SheetContext, items = ctx.panels.map((panel, index) => ({ panel, index }))): Promise<Blob> {
  return svgToPng(await markup(createElement(StripSvg, { ctx, items, pxPerMm: PX_PER_MM })));
}

export const baseName = (name: string) => name.trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') || 'track';
