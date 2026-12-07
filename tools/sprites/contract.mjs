// The PNG bike sprite sheet format, shared by the template, the importer and the app
// (src/preview/bikes.ts mirrors these numbers). See sprites/README.md.
//
// A sheet is a transparent PNG, COLS × ROWS cells of CELL px. Cell i shows the bike leaning
// FRAMES[i] degrees to the rider's LEFT (the app mirrors them for right leans). In every cell
// the bike points up (nose at the top), the middle of the wheelbase is at the cell centre,
// and the bike is BODY_PX long from the front tyre to the tail: that length is `lengthM`
// metres in bike.json.
export const CELL = 512;
export const COLS = 3;
export const ROWS = 2;
export const SHEET_W = CELL * COLS;
export const SHEET_H = CELL * ROWS;
export const FRAMES = [0, 10, 20, 30, 40, 50];
/** Bike length in px: leaves room in the cell for a rider hanging off at 50°. */
export const BODY_PX = 360;
/**
 * Cell height of the template given to the image model. The Gemini app offers 4:3 but not
 * 3:2, so the template is 4:3 (3 × 2 cells of CELL × TEMPLATE_CELL_H), matching its output.
 * The importer splits any image by proportion, so this only affects the template.
 */
export const TEMPLATE_CELL_H = 576;
/** Background the image model is asked to paint, keyed out by the importer. */
export const KEY = '#ff00ff';
/** Length of the generated vector bike used for the template silhouettes. */
export const SILHOUETTE_LENGTH_M = 2.0;
/** Tyre radius used to place lean frames (a leaned tyre's ends shift inward by r·sin θ). */
export const TYRE_R_M = 0.3;
