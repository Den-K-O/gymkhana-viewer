import { describe, expect, it } from 'vitest';
import { hitTest, onGate, rotateHandle, ROTATE_HANDLE_DIST } from '../../src/editor/hitTest';
import { track } from '../helpers';

describe('hitTest', () => {
  const t = track({ cones: { A: [0, 5], B: [0.3, 5] }, finish: { x: 0, y: 20, rotation: -Math.PI / 2 } });

  it('picks the nearest cone within tolerance (at least the cone radius)', () => {
    expect(hitTest(t, { x: 0.05, y: 5 }, 0.01)).toEqual({ kind: 'cone', id: 'A' });
    expect(hitTest(t, { x: 0.2, y: 5 }, 0.01)).toEqual({ kind: 'cone', id: 'B' });
    expect(hitTest(t, { x: 2, y: 5 }, 0.1)).toBeNull();
  });

  it('hits gates inside their box; the default start box spans y ∈ [-3, 0]', () => {
    expect(hitTest(t, { x: 0.5, y: -1.5 }, 0.1)).toEqual({ kind: 'gate', key: 'start' });
    expect(hitTest(t, { x: 0, y: -3.5 }, 0.1)).toBeNull();
    // finish faces −y, so its box extends to y > 20
    expect(hitTest(t, { x: 0, y: 21 }, 0.1)).toEqual({ kind: 'gate', key: 'finish' });
    expect(hitTest(t, { x: 0, y: 19 }, 0.1)).toBeNull();
  });

  it('line2 gates are hit only near their line', () => {
    const g = { ...t.start, type: 'line2' as const, depth: 0 };
    expect(onGate(g, { x: 0.5, y: 0.05 }, 0.1)).toBe(true);
    expect(onGate(g, { x: 0.5, y: -1 }, 0.1)).toBe(false);
  });

  it('the rotation handle of the selected gate wins', () => {
    const h = rotateHandle(t.start);
    expect(h.y).toBeCloseTo(ROTATE_HANDLE_DIST);
    expect(hitTest(t, h, 0.1, 'start')).toEqual({ kind: 'gateRotate', key: 'start' });
    expect(hitTest(t, h, 0.1)).toBeNull();
  });
});
