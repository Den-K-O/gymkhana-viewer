import { describe, expect, it } from 'vitest';
import { ukPlural } from '../../src/app/i18n';
import { en } from '../../src/app/strings.en';
import { uk } from '../../src/app/strings.uk';
import { buildPath } from '../../src/geometry/route';
import { track } from '../helpers';

/** Every key path in a strings object, with the kind of value (and a function's arity). */
function shape(o: unknown, at = ''): string[] {
  if (typeof o === 'function') return [`${at}()${o.length}`];
  if (Array.isArray(o)) return [`${at}[${o.length}]`];
  if (o && typeof o === 'object') return Object.keys(o).sort().flatMap((k) => shape((o as Record<string, unknown>)[k], `${at}.${k}`));
  return [`${at}:${typeof o}`];
}

const leaves = (o: unknown): string[] =>
  typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o as object).flatMap(leaves) : [];

describe('UI languages', () => {
  it('Ukrainian has every English string, of the same kind', () => {
    expect(shape(uk)).toEqual(shape(en));
  });

  it('no Ukrainian string is left in English', () => {
    // Key names, file formats and the rule book's name stay in Latin letters.
    const keep = /PNG|PDF|Ctrl|Shift|Backspace|Tab|Alt|Esc|Del|International GP|F1/g;
    const left = leaves(uk).filter((s) => /[A-Za-z]{4,}/.test(s.replace(keep, '')));
    expect(left).toEqual([]);
  });

  it('Ukrainian plurals', () => {
    const f = (k: number) => ukPlural(k, 'поворот', 'повороти', 'поворотів');
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map(f)).toEqual([
      'поворот',
      'повороти',
      'повороти',
      'поворотів',
      'поворотів',
      'поворотів',
      'поворотів',
      'поворот',
      'повороти',
      'поворотів',
      'поворот',
      'поворотів',
    ]);
  });

  it('the English issue texts match the messages the geometry writes', () => {
    // A slalom too tight for cone-centred turns (no tangent), and a cone in the way.
    const paths = [
      buildPath(track({ cones: { A: [0, 0], B: [0, 3] }, route: 'A L, B R' }), { closed: true }),
      buildPath(track({ cones: { A: [0, 5], B: [0, 10], X: [2, 7.5] }, route: 'A L, B L' })),
      buildPath(track({ cones: { A: [0, 4], B: [0, 8], C: [0, 12], D: [0, 16] }, route: 'A R, B L, C R, D L, C R, B L', centre: 'graze', R: 2.5 })),
    ];
    const issues = paths.flatMap((p) => p.issues);
    expect(new Set(issues.map((i) => i.code)).size).toBeGreaterThan(2);
    for (const iss of issues) {
      const args = { ...iss.args, turn: iss.turn !== undefined ? iss.turn + 1 : undefined };
      expect(en.issue[iss.code](args), iss.code).toBe(iss.message);
      expect(uk.issue[iss.code](args), iss.code).not.toMatch(/undefined|NaN/);
    }
  });
});
