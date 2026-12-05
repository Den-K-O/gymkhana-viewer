import { describe, expect, it } from 'vitest';
import { emptyTrack } from '../../src/model/defaults';
import { FIGURES } from '../../src/model/fixtures/figures';
import { parseTrack, serializeTrack, trackFileName, TrackFormatError } from '../../src/model/schema';

describe('schema', () => {
  it('round-trips every example figure', () => {
    for (const t of Object.values(FIGURES)) {
      const back = parseTrack(serializeTrack(t));
      expect(back.cones).toEqual(t.cones);
      expect(back.route.turns).toEqual(t.route.turns);
      expect(back.start).toEqual(t.start);
      expect(back.finish).toEqual(t.finish);
      expect(back.params).toEqual(t.params);
    }
  });

  it('fills defaults for a minimal file', () => {
    const t = parseTrack({ schema: 1, cones: [{ id: 'a', x: 0, y: 5 }] });
    const e = emptyTrack();
    expect(t.start).toEqual(e.start);
    expect(t.params).toEqual(e.params);
    expect(t.finish).toBeUndefined();
    expect(t.route.turns).toEqual([]);
  });

  it('keeps known params, ignores unknown keys and wrong types', () => {
    const t = parseTrack({ schema: 1, params: { turnRadius: 3, coneClearance: 'big', bogus: 1, grid: { step: 1 } } });
    expect(t.params.turnRadius).toBe(3);
    expect(t.params.coneClearance).toBe(0.6);
    expect('bogus' in t.params).toBe(false);
    expect(t.params.grid).toEqual({ step: 1, snap: true });
  });

  it('rejects bad input with a readable message', () => {
    expect(() => parseTrack('[]')).toThrow(TrackFormatError);
    expect(() => parseTrack({ schema: 2 })).toThrow(/schema/);
    expect(() => parseTrack({ schema: 1, cones: [{ id: 'a', x: 'one', y: 0 }] })).toThrow(/cones\[0\]\.x/);
    expect(() => parseTrack({ schema: 1, route: { turns: [{ at: { cone: 'a' }, dir: 'X' }] } })).toThrow(/dir/);
    expect(() => parseTrack({ schema: 1, start: { type: 'hex' } })).toThrow(/gate type/);
    expect(() => parseTrack('{not json')).toThrow();
  });

  it('makes safe file names', () => {
    expect(trackFileName({ ...emptyTrack(), name: 'GP-8 / club night!' })).toBe('GP-8-club-night.track.json');
    expect(trackFileName({ ...emptyTrack(), name: '  ' })).toBe('track.track.json');
    expect(trackFileName({ ...emptyTrack(), name: 'Фігура 8' })).toBe('Фігура-8.track.json');
  });
});
