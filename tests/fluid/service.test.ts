import { describe, expect, it } from 'vitest';
import { FluidService, fluidKey } from '../../src/fluid/service';
import { FIGURES } from '../../src/model/fixtures/figures';
import { setParams } from '../../src/model/ops';

describe('fluid service', { timeout: 60_000 }, () => {
  it('the key ignores fluidity, sim, grid and name but not geometry', () => {
    const t = structuredClone(FIGURES.gp8!);
    const k = fluidKey(t);
    expect(fluidKey(setParams(t, { fluidity: 0.9 }))).toBe(k);
    expect(fluidKey({ ...t, name: 'other' })).toBe(k);
    expect(fluidKey(setParams(t, { sim: { ...t.params.sim, vMax: 3 } }))).toBe(k);
    expect(fluidKey(setParams(t, { turnRadius: 1.5 }))).not.toBe(k);
    expect(fluidKey({ ...t, cones: t.cones.map((c, i) => (i ? c : { ...c, x: c.x + 0.1 })) })).not.toBe(k);
  });

  it('caches by (layout, f) and continues from the nearest f', () => {
    const s = new FluidService();
    const t = structuredClone(FIGURES.gp8!);
    const a = s.solve({ id: 1, track: setParams(t, { fluidity: 0.5 }) });
    expect(a.cached).toBe(false);
    const b = s.solve({ id: 2, track: setParams(t, { fluidity: 0.5 }) });
    expect(b.cached).toBe(true);
    expect(b.path).toBe(a.path);
    expect(b.id).toBe(2);
    const c = s.solve({ id: 3, track: setParams(t, { fluidity: 0.55 }) });
    expect(c.cached).toBe(false);
    expect(c.f).toBe(0.55);
  });
});
