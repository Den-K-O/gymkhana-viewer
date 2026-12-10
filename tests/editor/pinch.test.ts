import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, pinchView, type ScreenPt, type View } from '../../src/editor/useView';

const world = (v: View, p: ScreenPt) => ({ x: v.cx + p.x / v.zoom, y: v.cy - p.y / v.zoom });
const start: View = { cx: 3, cy: 12, zoom: 20 };

describe('pinchView', () => {
  it('keeps the world point under the midpoint under the new midpoint, and scales by the spread', () => {
    const a0 = { x: -50, y: 10 };
    const b0 = { x: 50, y: 10 };
    const a1 = { x: -80, y: 40 };
    const b1 = { x: 120, y: 40 };
    const v = pinchView(start, a0, b0, a1, b1);
    expect(v.zoom).toBeCloseTo(40);
    const m0 = world(start, { x: 0, y: 10 });
    const m1 = world(v, { x: 20, y: 40 });
    expect(m1.x).toBeCloseTo(m0.x);
    expect(m1.y).toBeCloseTo(m0.y);
  });

  it('two fingers moving together pan without zooming', () => {
    const v = pinchView(start, { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 40, y: -20 }, { x: 140, y: -20 });
    expect(v.zoom).toBe(20);
    expect(v.cx).toBeCloseTo(3 - 40 / 20);
    expect(v.cy).toBeCloseTo(12 - 20 / 20);
  });

  it('clamps the zoom and ignores coincident fingers', () => {
    expect(pinchView(start, { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0 }, { x: 10000, y: 0 }).zoom).toBe(MAX_ZOOM);
    expect(pinchView(start, { x: 5, y: 5 }, { x: 5, y: 5 }, { x: 0, y: 0 }, { x: 50, y: 0 }).zoom).toBe(20);
  });
});
