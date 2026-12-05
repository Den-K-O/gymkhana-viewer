import type { Dir } from '../model/types';
import { cross, sub, type Vec } from './vec';

/**
 * "Click where the bike goes" (SPEC §5.2). The approach runs from `from` (previous turn
 * anchor or the start point) towards the cone. A click to the right of that line means the
 * bike passes on the cone's right, so the cone is on the rider's left: a left turn (L).
 */
export function sideFromClick(from: Vec, cone: Vec, click: Vec): Dir {
  const approach = sub(cone, from);
  return cross(approach, sub(click, cone)) > 0 ? 'R' : 'L';
}
