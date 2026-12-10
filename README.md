# Gymkhana Track Builder

Browser app for designing moto-gymkhana courses: place cones and gates, build the riding
line by choosing which side of each cone to pass, preview the run as a top-down
animation, and print the course as a sequence of readable panels.

**Try it: https://den-k-o.github.io/gymkhana-viewer/** (works on phones and tablets too)

- **User manual: [docs/manual/MANUAL.md](docs/manual/MANUAL.md)**, in Ukrainian [docs/manual/MANUAL.uk.md](docs/manual/MANUAL.uk.md) (also in the app: press `?` or F1)
- Specification: [docs/SPEC.md](docs/SPEC.md)
- Bike sprites from an image model (template, prompts, importer): [sprites/README.md](sprites/README.md)
- Reference material (regulations, base-figure schemes, layouts; sources only): [docs/reference/](docs/reference/README.md)

## Setup

Requires Node 20+ (the repo pins 22 in `.nvmrc`).

```sh
nvm use          # or any Node ≥ 20
npm install
npm run dev      # http://localhost:5173
npm test         # geometry test suite
npm run build    # type-check + production build into dist/
npm run smoke    # browser smoke test against `npm run preview` (needs Chromium; CHROME=path)
npm run smoke:mobile  # the same for touch: bottom sheet, toolbar, pinch, route aiming
```

The manual's pictures are generated, so they follow the app:

```sh
npm run manual:figures                     # diagrams (docs/manual/img/*.svg, img/uk/*.svg) from the geometry code
npm run manual:shots -- http://localhost:4173/  # screenshots, against `npm run preview`
UI_LANG=uk npm run manual:shots -- http://localhost:4173/  # the Ukrainian ones, into img/uk/
```

## Languages

The UI is in English and Ukrainian (the selector next to the title; the default follows the
browser). Text lives in `src/app/strings.en.ts` and `src/app/strings.uk.ts`, which must have
the same shape (a test checks it); issue messages are formatted from their `args` by
`src/app/issueText.ts`. A change to the manual goes into both `MANUAL.md` and `MANUAL.uk.md`,
with the same sections and pictures (also checked).

## Layout

```
src/geometry/   pure path geometry: tangents, graze apex solver, validation, sampling
src/model/      track data model, defaults, base-figure fixtures
src/editor/     SVG canvas (pan/zoom, hit-testing, drag), drawing layers, side panels
src/app/        app shell, editor store (undo/redo), persistence, UI strings (en, uk)
src/sim/        speed profile (lean, roll-rate, accel/brake limits)
src/preview/    animation: sprite, playback, HUD, overlay
src/help/       in-app user manual (renders docs/manual/MANUAL.md or MANUAL.uk.md)
src/assets/     bike sprite sheets (classic: npm run sprites:bike)
tools/          sprite generator, browser smoke test, manual figures and screenshots
tests/          Vitest suites (SPEC §9)
docs/           user manual, spec and reference material
```

## Status

| Milestone | State |
|-----------|-------|
| M0 scaffold | done |
| M1 geometry core + tests (G1–G21, F1, F1b, F2, F5, F6, repeats) | done |
| M2 editor layout (place/move cones, gates, numeric input, undo, save/load) | done |
| M3 route mode (live preview, side-by-click, laps, pivots) | done |
| M4 sim + sprites + animation | done |
| M4b fluidity solver (worker, continuation, FL tests) | done |
| M5 print / export (panels, pages, setup sheet, SVG/PNG, browser print) | done |
| User manual (in-app help, generated figures and screenshots) | done |
| Ukrainian UI and manual | done |
| M6 polish | next |

Layout mode works: click to add cones (grid snap, Alt to bypass), drag cones and gates,
rotate gates with their handle, type coordinates or offsets from another cone, place a
separate finish gate, undo/redo, autosave, and Open/Save `.track.json` files. Riding
parameters (R, clearance, centre mode, fluidity) are stored with the track.

Route mode (2): hover near a cone to preview the turn, click on the side the bike should
pass (Tab flips), click the same cone again for a lap, Alt+click or the Pivot tool for a
free pivot. Select turns in the list (Shift+click for a range to repeat) or Ctrl+click an
arc; flip (X), change laps, graze/cone centre (C), drag the graze centre handle to pin
it, insert before, delete. Only the GP-8 example ships with a route.

Fluidity: above 0 the app solves a smooth "fluid" line in a Web Worker (a constrained
optimiser trading length against curvature change, §4.7) and shows it in Layout and
Preview modes; the geometric line appears instantly and is replaced when the solve
finishes (≈ 0.05–0.7 s). Route mode keeps editing the geometric line and draws the
fluid one as a dashed underlay. Results are cached, so undo and slider round-trips are
instant.

Print mode (4): the route split into readable panels (automatic, click a dot to add or
remove a break), laid out on A4/Letter pages with header and scale bar, an optional
setup sheet with cone coordinates, B&W line styles. Print (or Save as PDF) from the
browser, or download an SVG of the pages, a PNG strip, or a PNG per panel.

Preview mode (3): animated run with lean-angle sprites, play/pause (Space), speed,
scrubber, follow camera, trail, speed colours and a HUD. The speed profile respects
lean angle, roll rate, acceleration and braking (Club / Elite rider presets).

## License

[MIT](LICENSE), covering the code, the user manual and the bike sprites. The third-party
reference material listed in [docs/reference/](docs/reference/README.md) is not part of the
project and not covered.
