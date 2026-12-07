import { describe, expect, it } from 'vitest';
import * as contract from '../../tools/sprites/contract.mjs';
import { SHEET, SKINS, sheetFrame, skinById } from '../../src/preview/bikes';

const rad = (d: number) => (d * Math.PI) / 180;

describe('PNG bike sheets', () => {
  it('use the same format as the sprite tools', () => {
    expect(SHEET.cell).toBe(contract.CELL);
    expect(SHEET.cols).toBe(contract.COLS);
    expect(SHEET.rows).toBe(contract.ROWS);
    expect(SHEET.bodyPx).toBe(contract.BODY_PX);
    expect([...SHEET.frames]).toEqual(contract.FRAMES);
  });

  it('pick the nearest 10° cell and mirror right leans', () => {
    expect(sheetFrame(0)).toEqual({ col: 0, row: 0, mirror: false });
    expect(sheetFrame(rad(14))).toEqual({ col: 1, row: 0, mirror: false });
    expect(sheetFrame(rad(26))).toEqual({ col: 0, row: 1, mirror: false });
    expect(sheetFrame(rad(-31))).toEqual({ col: 0, row: 1, mirror: true });
    expect(sheetFrame(rad(-70))).toEqual({ col: 2, row: 1, mirror: true });
    expect(sheetFrame(rad(4)).mirror).toBe(false);
  });

  it('always offer the drawn bike, and fall back to it', () => {
    expect(SKINS[0]!.id).toBe('classic');
    expect(skinById('no-such-bike').id).toBe('classic');
    for (const s of SKINS.slice(1)) {
      expect(s.url, s.id).toBeTruthy();
      expect(s.lengthM, s.id).toBeGreaterThan(1);
    }
  });
});
