/**
 * Bike looks for the preview sprite: the PNG sprite sheets in src/assets/bikes/<id>/
 * (sheet.png + bike.json), found at build time. 'classic' is rendered from the 3D model in
 * tools/gen-sprites.ts and is the default.
 * The sheet format is tools/sprites/contract.mjs (a test keeps these numbers in step).
 */
export const SHEET = {
  cell: 512,
  cols: 3,
  rows: 2,
  /** Bike length in px, front tyre to tail, in every cell. */
  bodyPx: 360,
  /** Lean of each cell, degrees to the rider's left; right leans are mirrored. */
  frames: [0, 10, 20, 30, 40, 50],
} as const;

export interface BikeSkin {
  id: string;
  name: string;
  /** PNG sheet URL. */
  url: string;
  lengthM: number;
}

interface BikeMeta {
  name?: string;
  lengthM?: number;
}

const metas = import.meta.glob('../assets/bikes/*/bike.json', { eager: true, import: 'default' }) as Record<string, BikeMeta>;
const sheets = import.meta.glob('../assets/bikes/*/sheet.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const idOf = (path: string) => /bikes\/([^/]+)\//.exec(path)?.[1] ?? path;

const DEFAULT_ID = 'classic';

/** Every sheet, the default first, then by name. */
export const SKINS: BikeSkin[] = Object.entries(sheets)
  .map(([path, url]) => {
    const id = idOf(path);
    const meta = Object.entries(metas).find(([p]) => idOf(p) === id)?.[1] ?? {};
    return { id, name: meta.name ?? id, url, lengthM: meta.lengthM ?? 2.05 };
  })
  .sort((a, b) => +(b.id === DEFAULT_ID) - +(a.id === DEFAULT_ID) || a.name.localeCompare(b.name));

export const CLASSIC: BikeSkin = SKINS[0]!;

export const skinById = (id: string) => SKINS.find((s) => s.id === id) ?? CLASSIC;

/** Sheet cell for a lean angle (radians, + = left): nearest 10° frame, mirrored for right leans. */
export function sheetFrame(leanRad: number): { col: number; row: number; mirror: boolean } {
  const deg = (leanRad * 180) / Math.PI;
  const max = SHEET.frames[SHEET.frames.length - 1]!;
  const step = SHEET.frames[1]! - SHEET.frames[0]!;
  const q = Math.max(-max, Math.min(max, Math.round(deg / step) * step));
  const i = SHEET.frames.indexOf(Math.abs(q) as (typeof SHEET.frames)[number]);
  return { col: i % SHEET.cols, row: Math.floor(i / SHEET.cols), mirror: q < 0 };
}

const BIKE_KEY = 'gymkhana.bike';
export function savedBike(): string {
  try {
    return (typeof localStorage !== 'undefined' && localStorage.getItem(BIKE_KEY)) || CLASSIC.id;
  } catch {
    return CLASSIC.id;
  }
}
export function saveBike(id: string) {
  try {
    localStorage.setItem(BIKE_KEY, id);
  } catch {
    // Storage disabled: the choice lasts until reload.
  }
}
