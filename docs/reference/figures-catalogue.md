# Base-figure catalogue (layouts in spec coordinates)

These are transcribed from the scheme images in `figures-ua/` and `course-maps/`.

**Coordinates** follow SPEC §3:
- Units are metres.
- The origin is the centre of the gate's **front** edge (the start line).
- **+y** points down the course and **+x** to the right.
- The gate occupies y ∈ [−depth, 0].

**Gate types:**
- `box4`: 4 corner cones.
- `box6-lanes`: 6 cones; the box is split lengthwise into a 1 m start lane (S) and a
  1 m goal lane (G).
- `line2`: a start line marked by 2 cones only.

A "?" marks a value the scheme does not state; it is estimated from the drawing.

| # | Figure | Gate (w × d, type) | Cones (x, y) | Panels | Best time* | Notes |
|---|--------|--------------------|--------------|--------|-----------|-------|
| 1 | **GP-8** (8の字GP) | 2 × 3, `box6-lanes`; S lane right, G lane left ("S/G may be swapped") | A (0, 3), B (0, 15) | 1 + "×5" | 25.27 s | 5 figure-eights. Out of S on the right of A, back into G on the left of A. Confirms the F1 route `A L, (B R, A L)×5`. |
| 2 | **Rotation GP** | 2 × 3, `box4` | A (0, 3), B (0, 15) | 2 | 20.99 s | Multi-lap rotations around B and A; the spirals show the lap count. |
| 3 | **L GP** | 1.5 × 3, `box4` | A (0.75, 5), B (0.75, 10), C (−4.25, 10) | 3 | 19.48 s | The cone column lines up with the gate's **right** side, not its centre. |
| 4 | **Umigame GP** | 1.5 × 3, `box4` | A (0, 4), B (−3.5, 10), C (3.5, 10), D (0, 16) | 3 | 39.90 s | See `course-maps/`. |
| 5 | **Umigame GP2** | same | same | 3 | 44.29 s | |
| 6 | **Umigame GP3** | same | same | 3 | 59.72 s | |
| 7 | **Shiso GP** (しそGP) | line ≈2 m wide?, `line2` (start line only, no box) | A (0, 4), B (0, 8), C (0, 12), D (0, 16) | **5** | 39.99 s | Panels: 1 slalom up and back, 2 "butterfly", 3 double loop (mirror of 2), 4 big figure-eight, 5 big and small circles to G. **Panels 2 and 3 loop around empty space beside the column, not around a cone.** With 4 m spacing, an alternating slalom needs **R < 2 m**. |
| 8 | **Triangle GP** (三角GP, T. Uno) | 1.5 × 3, `box4` | Equilateral triangle, 9 m sides, apex towards the gate: A (0, d), B (−4.5, d + 7.794), C (4.5, d + 7.794). d not stated, ≈3? | 2 | 39.74 s | 360° rotations, left and right, around all three cones. |
| 9 | **Satokana GP** | **3 × 5**, `box4` | A (0, 3), B (0, 8), C (0, 13), D (0, 18) | **5** | 47.78 s | Shiso-like at 5 m spacing. Panels: chain of loops up and back, mirrored rotations on the near and far cones (×2), big figure-eight, then turn / rotate / turn into the gate. |
| 10 | **Kota GP** | 2 × 3, `box4` | A (0, 3), B (0, 7), C (0, 11), D (0, 15) | 4 | 36.73 s | Panel 1: loops of growing size, around A, then B, C and D, each returning past A. **Passes repeat on the same circle around A**, so print must offset them. Panel 3: figure-eight. Panel 4: slalom to the gate. |
| 11 | **Ikkyukana** | **1 × 3**, `box4` | Pairs at x = ±2.5: (±2.5, 5), (±2.5, 10), (±2.5, 15) | 4 | 38.20 s | Very narrow gate. Four 360° rotations. **Panel 3 has a spiral loop in empty space** beyond the top-right cone. Panels start with a "⊥" bar mark. |
| 12 | **High-Speed Switch & Link GP** | 2 × 3, `box4` | Pairs (±2.5, 5), (±2.5, 10), (±2.5, 15); single cone (0, 20) | 4 | 62.23 s | Big fast sweeps, many 360° rotations. Hand-drawn. |
| 13 | **Arrow GP** (箭头) | 2 × 3, `box4` | A (0, 3), B (−4, 12), C (4, 12), D (0, 17) | 4 | 59.37 s | Two-colour knot-style crossings. A **dot** marks where each panel continues. "start" / "goal" labels. |
| 14 | **Double GP** ("Double 8") | 2 × 3, `box4` | A (0, 3), B (0, 15) | 4 | 32.45 s | Figure-eight ×1, rotations on A and B, figure-eight ×1, rotations on B and A, then the gate. Direction shown by **arrowheads along the line** rather than colour changes. |
| 15 | **TUNA GP** | **2 × 5**, `box6-lanes` (out on one lane, back on the other) | A (0, 3), B (0, 12), C (−4, 15), D (4, 15) | 1 + "×5" | 44.84 s | The figure-eight is an oval around A–B joined by a crossing to an oval around C–D. C and D are perpendicular to the axis, and B→C = 5 m. 5 laps, either direction ("左右問わず"). The source draws it sideways, so the gate rotation must be supported. |
| 16 | **KAY GP** (改GP) | 2 × 3, `box4` | A (0, 3), B (0, 7), C (0, 11), D (0, 15) | 3 | 42.92 s | Same layout as Kota. Panels: parallel passes right and left, a small figure-eight, then 4 rotations (medium, then tight) on one cone, around the last cone into the gate. Drawn on grid paper; red marks the final phase. |

\* Best approved time on the Motogymkhana Ukraine base-figure tables as of 2026-12-05
(`figures-ua/descriptions-uk.md`). These are **reference targets for the
run-time simulator**: an elite run sets a lower bound that a plausible simulation
should approach but not beat by much.

## Observations that affect the spec
1. **Gate variants.** 4-cone box (most common), 6-cone box split into S/G lanes
   (GP-8, TUNA), and a 2-cone start line only (Shiso). Sizes range from 1 × 3 to
   3 × 5 m. A lane gate means the start and finish points differ.
2. **Loops around empty space** (Shiso panels 2–3, Ikkyukana panel 3) cannot be built
   from cone turns. They need **free pivots**: an invisible turn centre placed by the
   user, using the same R.
3. **Repeated passes on the same circle** (Kota panel 1, Rotation, Satokana) overlap
   exactly at constant R. Print must offset parallel passes, like subway-map lines,
   not only multi-lap spirals.
4. **Panel count ranges from 1 to 5.** Single-panel schemes use a "×N" repeat
   annotation (GP-8, TUNA). The **repeat-block** notation is worth supporting: a
   route section marked ×N.
5. **Panel start markers vary:** "Y" tail (Umigame, Rotation), "⊥" bar (Ikkyukana),
   dot (Arrow), "S"/"G" labels (Shiso, GP-8). Every scheme ends a panel with an
   arrowhead.
6. **Direction cues:** colour changes (Umigame, Kota, Rotation), arrowheads along
   the line (Double 8, Shiso), or two-colour knot style (Arrow).
7. Cone columns are not always on the gate axis (L GP).
