import { describe, expect, it } from 'vitest';
import { nextSheet } from '../../src/app/ui';

describe('bottom sheet', () => {
  it('a tap opens a peeking sheet to half and closes an open one', () => {
    expect(nextSheet('peek', 3)).toBe('half');
    expect(nextSheet('half', -2)).toBe('peek');
    expect(nextSheet('full', 0)).toBe('peek');
  });

  it('a swipe moves one step, and stops at the ends', () => {
    expect(nextSheet('peek', -80)).toBe('half');
    expect(nextSheet('half', -80)).toBe('full');
    expect(nextSheet('full', -80)).toBe('full');
    expect(nextSheet('full', 80)).toBe('half');
    expect(nextSheet('peek', 80)).toBe('peek');
  });
});
