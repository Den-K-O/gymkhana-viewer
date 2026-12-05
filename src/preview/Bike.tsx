/** Bike sprite (SPEC §6.3): the generated symbol sheet, inlined once, used by lean frame. */
import sheet from '../assets/sprites/bike.svg?raw';

const DEFS = /<defs>([\s\S]*)<\/defs>/.exec(sheet)?.[1] ?? '';
export const FRAME_STEP_DEG = 10;
export const FRAME_MAX_DEG = 50;

/** Nearest frame id for a lean angle (radians, + = left). */
export function frameFor(leanRad: number): string {
  const deg = (leanRad * 180) / Math.PI;
  const q = Math.max(-FRAME_MAX_DEG, Math.min(FRAME_MAX_DEG, Math.round(deg / FRAME_STEP_DEG) * FRAME_STEP_DEG));
  return q === 0 ? 'bike-0' : `bike-${q > 0 ? 'L' : 'R'}${Math.abs(q)}`;
}

/** Put once inside the canvas <svg>. */
export function BikeDefs() {
  return <defs dangerouslySetInnerHTML={{ __html: DEFS }} />;
}

/** Render inside the world (y-up) group. Heading in radians. */
export function Bike({ x, y, heading, lean }: { x: number; y: number; heading: number; lean: number }) {
  return <use className="bike" href={`#${frameFor(lean)}`} transform={`translate(${x} ${y}) rotate(${(heading * 180) / Math.PI})`} />;
}
