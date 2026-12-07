/**
 * Bike sprite (SPEC §6.3): the generated vector symbol sheet, or a PNG sprite sheet chosen
 * in the Preview panel (see bikes.ts), drawn for the current lean with a soft shadow.
 */
import sheet from '../assets/sprites/bike.svg?raw';
import { SHEET, sheetFrame, skinById, type BikeSkin } from './bikes';
import { usePlayback } from './playback';

const DEFS = /<defs>([\s\S]*)<\/defs>/.exec(sheet)?.[1] ?? '';
export const FRAME_STEP_DEG = 10;
export const FRAME_MAX_DEG = 50;

/** Nearest frame id for a lean angle (radians, + = left). */
export function frameFor(leanRad: number): string {
  const deg = (leanRad * 180) / Math.PI;
  const q = Math.max(-FRAME_MAX_DEG, Math.min(FRAME_MAX_DEG, Math.round(deg / FRAME_STEP_DEG) * FRAME_STEP_DEG));
  return q === 0 ? 'bike-0' : `bike-${q > 0 ? 'L' : 'R'}${Math.abs(q)}`;
}

/** Put once inside the canvas <svg>. The shadow is in world metres (y up): down and right. */
export function BikeDefs() {
  return (
    <defs>
      <filter id="bike-shadow" x="-40%" y="-40%" width="180%" height="180%">
        <feDropShadow dx="0.07" dy="-0.09" stdDeviation="0.05" floodColor="#000" floodOpacity="0.35" />
      </filter>
      <g dangerouslySetInnerHTML={{ __html: DEFS }} />
    </defs>
  );
}

/**
 * One cell of a PNG sheet in the bike's frame (x forward, y to the rider's left, metres).
 * The image has the nose up and the rider's left on the image's left, cell centre at the
 * origin; right leans use the left-lean cell mirrored.
 */
function PngFrame({ skin, lean }: { skin: BikeSkin; lean: number }) {
  const { col, row, mirror } = sheetFrame(lean);
  const k = skin.lengthM / SHEET.bodyPx;
  const c = SHEET.cell;
  const h = (c / 2) * k;
  return (
    <g transform={`matrix(0 ${mirror ? k : -k} ${-k} 0 ${h} ${mirror ? -h : h})`}>
      <svg width={c} height={c} viewBox={`${col * c} ${row * c} ${c} ${c}`}>
        <image className="bike-png" href={skin.url} width={c * SHEET.cols} height={c * SHEET.rows} />
      </svg>
    </g>
  );
}

/** Render inside the world (y-up) group. Heading in radians. */
export function Bike({ x, y, heading, lean }: { x: number; y: number; heading: number; lean: number }) {
  const skin = skinById(usePlayback((s) => s.bike));
  return (
    <g transform={`translate(${x} ${y})`} filter="url(#bike-shadow)">
      <g transform={`rotate(${(heading * 180) / Math.PI})`}>
        {skin.url ? <PngFrame skin={skin} lean={lean} /> : <use className="bike" href={`#${frameFor(lean)}`} />}
      </g>
    </g>
  );
}
