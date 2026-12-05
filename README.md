# Gymkhana Track Builder

Browser app for designing moto-gymkhana courses: place cones and gates, build the riding
line by choosing which side of each cone to pass, preview the run as a top-down
animation, and print the course as a sequence of readable panels.

- Specification: [docs/SPEC.md](docs/SPEC.md)
- Reference material (regulations, base-figure schemes, layouts): [docs/reference/](docs/reference/README.md)

## Setup

Requires Node 20+ (the repo pins 22 in `.nvmrc`).

```sh
nvm use          # or any Node ≥ 20
npm install
npm run dev      # http://localhost:5173
npm test         # geometry test suite
npm run build    # type-check + production build into dist/
```

## Layout

```
src/geometry/   pure path geometry: tangents, graze apex solver, validation, sampling
src/model/      track data model, defaults, base-figure fixtures
src/editor/     SVG viewport and drawing layers
src/app/        app shell, UI strings
tests/          Vitest suites (SPEC §9)
docs/           spec and reference material
```

## Status

| Milestone | State |
|-----------|-------|
| M0 scaffold | done |
| M1 geometry core + tests (G1–G21, F1, F1b, F2, F5, F6, repeats) | done |
| M2 editor layout (place/move cones, gates, numeric input, undo, save/load) | next |
| M3 route mode (live preview, side-by-click, laps, pivots) | — |
| M4 sim + sprites + animation, M4b fluidity solver | — |
| M5 print / export | — |
| M6 polish | — |

The current app is a viewer: pick a base figure, adjust R, clearance and centre mode,
and see the geometric (f = 0) line with its issues. Only GP-8 has a route so far; the
others get theirs in Route mode (M3).
