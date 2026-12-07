# Bike sprites: making new bikes with an image model

The Preview bike can be any PNG sprite sheet. This folder has what you need to get one out of an image model (written for **Nano Banana**, Gemini's image model) and into the app:

| File | What it is |
|---|---|
| `template.png` | The layout to give the model (4:3, 1536 × 1152): six panels on flat magenta, with guides and grey pose silhouettes. |
| `guides.png` | The same guides on transparency, to lay over a finished sheet in GIMP. |
| `raw/` | Put the model's images here (suggested; any path works). |
| `out/` | The importer's review images (not committed). |

## The workflow

1. **Generate.** In Gemini (app or AI Studio), attach `template.png`, paste the [master prompt](#master-prompt) with a [bike](#bikes) filled in, and set the aspect ratio to **4:3**, the template's shape (the Gemini app has no 3:2). Generate a few and keep the best. If a detail is off, fix it with a [follow-up prompt](#follow-up-prompts).
2. **Save** the image as `sprites/raw/<id>.png`, for example `sprites/raw/supermoto.png`.
3. **Import:**
   ```sh
   npm run sprites:import -- sprites/raw/supermoto.png --id supermoto --name "Supermoto" --length 2.15
   ```
   This writes `src/assets/bikes/supermoto/sheet.png` and `bike.json`, and prints a line per frame. Read the `WARN`s.
4. **Review** `sprites/out/supermoto-check.png`: the result on a checkerboard, with the guides.
5. **Fine-tune in GIMP** if needed (see [GIMP](#gimp)).
6. **Look at it in the app:** `npm run dev` → Preview → **Bike**. New bikes appear in the list by themselves.

## The sheet format

What the app reads, and what the importer produces (numbers in `tools/sprites/contract.mjs`):

- One **transparent PNG, 1536 × 1024**: 3 columns × 2 rows of 512 px cells.
- Cells left to right, top to bottom: lean **0°, 10°, 20°, 30°, 40°, 50°, all to the rider's left**. The app mirrors them for right leans, so anything one-sided (an exhaust, a number) swaps sides in right turns.
- **Seen from directly above, nose pointing up.** The rider's left is the image's left.
- **The middle of the wheelbase on the cell's centre.** The bike is **360 px long** from the front tyre to the tail, which is `lengthM` metres in `bike.json`.
- Leaning moves everything above the ground toward the inside (image left): the rider most, the tyres a little. The ground line stays on the cell's vertical centre line.
- No shadow: the app adds one.

`bike.json`:

```json
{ "name": "Supermoto", "lengthM": 2.15 }
```

### Importer options

| Option | Default | Use |
|---|---|---|
| `--length` | `2.05` | Bike length in metres; sets the sprite's size on the course. |
| `--key` | `auto` | Background colour, e.g. `#ff00ff`. `auto` takes it from the image's border. A transparent PNG needs no key. |
| `--tolerance` | `70,150` | Colour distance where the background starts to show / is fully gone. Raise it if a magenta haze remains; lower it if parts of the bike vanish. |
| `--align` | `tyres` | `tyres`: centre the bike sideways on its tyres (best for model output). `bbox`: on its outline. `cell`: keep the placement as drawn, for sheets you aligned by hand. |

The importer splits the image into the 3 × 2 grid by proportion, so any size works. It keys out the background, cleans up magenta fringes, and drops small specks such as stray labels. It then scales every frame to the same length and aligns it. Every frame is normalised on its own, so size drift between panels doesn't matter. A bike crossing into the next panel does: the importer warns with `touches the cell edge`.

## Master prompt

Start a **new chat**, attach `template.png`, set the aspect ratio to **4:3**, and paste this with `[BIKE]`, `[RIDER]` and `[STYLE]` filled in from the lists below. There is a [filled-in example](#example) to copy.

> Use the attached image as a strict layout template for a game sprite sheet: six panels in a 3 × 2 grid, each with a grey silhouette of a motorcycle and rider seen from directly above. Draw one finished sprite in each panel, in place of the silhouette. Output a 4:3 image with the same layout.
>
> **The most important rule:** in all six panels the motorcycle points STRAIGHT UP, with the front tyre at the top, the rear tyre at the bottom, and both tyres on the dashed vertical line through the middle of the panel. Never rotate or angle the bike in the picture. The panels differ only in how far the bike LEANS (tilts sideways), never in which way it points.
>
> **Subject:** [BIKE], ridden by [RIDER]. It is the same motorcycle and the same rider in all six panels: identical model, colours, livery, helmet design and size.
>
> **View:** a true top-down, orthographic bird's-eye view, as if photographed by a drone directly overhead. No perspective. We see the top of the helmet, the rider's shoulders and back, the tank, the seat, the tops of both tyres and the handlebar from above.
>
> **What leaning looks like from above:** the bike tilts towards its left side, as if falling over to the left. The tyres stay on the vertical centre line, while everything higher up (the handlebar, tank, seat and above all the rider) slides to the LEFT of the tyres, further with each panel. The more it leans, the more of the bike's right-hand side faces the camera (right engine cover, right footpeg, exhaust), and the shorter the handlebar looks. The rider never stays centred: they hang off to the left, with the hips off the left side of the seat, the left knee pointing out to the left, and the shoulders and helmet furthest left. The front wheel stays almost straight.
>
> **Panel by panel** (top row left to right, then bottom row):
> 1. 0°: perfectly upright and symmetrical, the rider sitting centred.
> 2. 10° lean left: the helmet slightly left of the tank.
> 3. 20°: the helmet beside the left edge of the tank, the hips starting to move left.
> 4. 30°: the helmet clearly outside the bike on the left, the left knee out.
> 5. 40°: the rider well off the left side, the helmet about one bike-width left of the tyres, the bike's right side clearly visible.
> 6. 50°: maximum lean: the rider's body almost entirely left of the bike, the helmet about two bike-widths left of the tyres, the bike seen strongly from its right side.
>
> Follow the grey silhouette in each panel for these poses. Each panel must look clearly different from its neighbours.
>
> **Placement:** each motorcycle stays entirely inside its own panel. The front tyre touches the short upper line and the rear end the short lower line. All six are the same size.
>
> **Background:** fill the whole image edge to edge with flat, pure magenta (#FF00FF): no gradient, no texture, no floor, no shadow, no vignette, no panel borders. Nothing in the sprites is magenta or pink.
>
> **Style:** [STYLE]
>
> Do not draw the white guide lines, the grid, the labels or the grey silhouettes; they are only references. No text, no logos, no numbers, no watermark.
>
> Before finishing, check: every bike points straight up, none is rotated; the rider moves further left in every panel; same bike, same size; flat magenta background.

**[STYLE]**, pick one:

- *Illustrated (best at small sizes):* "clean, high-quality 2D game art in a modern top-down racing game style: bold readable shapes, crisp edges, flat colours with soft cel shading, light from the top left, a thin darker outline around the whole sprite."
- *Realistic:* "a realistic, high-detail 3D render with studio lighting from directly above, accurate materials (painted plastic, rubber, brushed metal, textile riding suit) and sharp focus, isolated on the magenta background."

### Example

The bike and rider from the first try (the style worked well), ready to paste after the template is attached:

- `[BIKE]` → a supermoto motorcycle in black and white with red and blue pinstripes: tall and slim, long flat seat, wide handlebars with black hand guards, high front mudguard, white number-plate side panels, black wheels
- `[RIDER]` → a rider in a red and white textile riding suit with white shoulder and elbow panels, black gloves and a glossy red helmet with a dark visor
- `[STYLE]` → the *Illustrated* line above

Import it with `--length 2.15`.

## Bikes

Fill in `[BIKE]`. The lengths are for `--length`.

| Bike | `[BIKE]` | Length |
|---|---|---|
| Gymkhana naked | a 400–650 cc naked street motorcycle set up for gymkhana: no fairing, wide tapered motocross-style handlebars, small round headlight, crash bobbins on the frame, short tail, upswept exhaust on the right | 2.05 |
| Supermoto | a supermoto motorcycle: tall and slim, long flat seat, wide handlebars with hand guards, high front mudguard, number-plate side panels, 17-inch road tyres | 2.15 |
| Sport bike | a fully faired 600 cc sport motorcycle: sharp fairing, small windscreen, clip-on bars, fat rear tyre, compact tail | 2.05 |
| Café racer | a retro café racer: long sculpted tank, single humped seat, round headlight, low clip-on bars, spoked wheels, chrome details | 2.05 |
| Adventure | a big adventure motorcycle: tall wide tank, small screen, high wide handlebars with hand guards, engine guard bars, spoked wheels | 2.25 |
| Maxi scooter | a sporty maxi scooter: wide flat floorboard, large step seat, front apron, small wheels, upright handlebar with a cowl | 2.10 |
| Mini bike | a 125 cc mini motorcycle with 12-inch wheels: chunky little tank, short flat seat, upright handlebars, stubby tail | 1.75 |
| Electric naked | a modern electric naked motorcycle: angular battery block where the engine would be, no exhaust, minimalist tail, wide bars | 2.00 |

**[RIDER]** ideas:

- a rider in a matte black one-piece leather suit with orange stripes and a white helmet with an orange and black graphic
- a rider in a red and white textile jacket, black trousers, black gloves and a red helmet with a dark visor
- a rider in a bright yellow and grey suit, black back protector hump, yellow helmet with a mirrored visor
- a rider in a blue and white race suit with white knee sliders, blue helmet with white stripes

Bike colours go into `[BIKE]`, e.g. "… in glossy white with a red frame and black wheels". Pick colours that contrast with each other from above, and avoid pink and purple, which fight the magenta key.

## Follow-up prompts

Send these in the same chat as the image.

- **Different bikes in different panels:** "All six panels must show exactly the motorcycle and rider from panel 1, with identical colours and details. Redraw panels 2–6 to match panel 1, changing only the lean angle as before."
- **Not enough lean:** "In panels 4, 5 and 6 the rider should hang off much further to the left: helmet and shoulders well to the left of the bike, left knee pointing out, the bike visibly tilted so we see more of its right side."
- **Perspective crept in:** "The view must be straight down from directly above, with no perspective: we should not see the front or the sides of the rider's face or the bike's wheels from the side. Redraw as a true top-down orthographic view."
- **Rotated:** "In every panel the motorcycle must point straight up, with the front tyre at the top and the rear at the bottom. Straighten panel N."
- **Rotated instead of leaning** (the nose swings sideways and the rider stays centred; the most common failure): "You ROTATED the motorcycle instead of LEANING it. In every panel it points straight up, with both tyres on one vertical line; never rotate it. Leaning is a sideways tilt seen by a drone directly above: the tyres stay on the centre line, while the handlebar, tank, seat and above all the rider slide to the LEFT of the tyres, more with each panel, and we see more of the bike's right side. The rider hangs off to the left: hips off the left of the seat, left knee out, helmet outside the bike on the left (about one bike-width at 40°, two at 50°)." If it persists, make one frame at a time from the upright panel, then lay them out in GIMP.
- **Background:** "Replace the background with one flat, pure magenta #FF00FF everywhere, with no shading, no shadow under the bikes and no borders between the panels."
- **Leftover guides:** "Remove all remaining white lines, grid lines and text labels; keep only the six sprites on flat magenta."
- **Too big or overlapping:** "Make each motorcycle smaller so it fits fully inside its panel with a clear margin, the same size in all six panels."

### Getting a consistent set

- **Hero first.** Generate the upright bike alone at 1:1 with the master prompt's *Subject*, *View*, *Background* and *Style* paragraphs. Iterate until you love it. Then attach the hero as a **second image** with the template and add: "Image 2 shows the exact motorcycle and rider to draw in every panel; copy its design precisely."
- Generate several sheets and mix: a good 50° frame from one run can be pasted into another in GIMP if the colours match.
- Simple, high-contrast designs survive the trip down to sprite size (about 60–80 px on screen) much better than fine detail.

## GIMP

For a frame that needs a nudge, there are two places to fix it:

- **On the raw image, then re-import.** Move or scale the bike within its panel, then run the importer again. The importer re-does the alignment and scale.
- **On the final sheet,** `src/assets/bikes/<id>/sheet.png`:
  1. Open it, then **File → Open as Layers…** `sprites/guides.png`, and keep that layer on top.
  2. Line each frame up: nose at the top line, tail at the bottom line, tyres on the dashed centre line (a little to the left of it at deep lean).
  3. **Colors → Color to Alpha** removes any leftover magenta haze.
  4. Hide the guides layer, then **File → Export As…** PNG at 1536 × 1024, keeping the transparency.
  5. Optional: `npm run sprites:import -- src/assets/bikes/<id>/sheet.png --id <id> --align cell` re-checks it, writes the review image and keeps your placement.

`npm run sprites:template` re-creates `template.png` and `guides.png` from the 3D reference bike (`npm run sprites:bike` renders it, and the Classic sheet), in case the format in `tools/sprites/contract.mjs` changes.
