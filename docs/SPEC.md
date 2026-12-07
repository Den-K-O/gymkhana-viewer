# Moto-Gymkhana Track Builder & Viewer — Specification (draft v0.5)

Browser app for designing moto-gymkhana courses (cones + start gate), building the
riding line by clicking which side of each cone to pass, previewing the run as a
top-down animation, and printing the course as a sequence of readable panels.

---

## 1. Domain reference (research summary)

### 1.1 Cones — Adachi colour system (MCF / Moto Gymkhana Association UK regs, §6.1)
| Cone                          | Meaning                         |
|-------------------------------|---------------------------------|
| Red                           | Right turn (cone on rider's right, clockwise) |
| Blue                          | Left turn (cone on rider's left, counter-clockwise) |
| Red + yellow band             | Right turn > 270°               |
| Blue + yellow band            | Left turn > 270°                |
| Yellow pair                   | Ride between (gate)             |
| Yellow pair + white line      | Front wheel must touch the line |
| Yellow + black band           | Out of bounds                   |
| Orange                        | Course boundary / route guide   |

Official cone height is 45 cm (30 cm minimum in some series). Many published schemes
(e.g. the Japanese Umigame maps) skip the colour code and draw every course cone the
same colour, so colour coding is a **display option** derived from the route
(§4.6), not something the user has to set.

### 1.2 Start / finish gate
- Rectangle marked by **4 cones at the corners**, with lines painted between them.
- UK regs: start box and goal box, each **min 1.5 m wide**, **3–5 m long**. The start
  box has a 25 cm line at the front.
- International / Japanese series: one combined start-finish box. Examples:
  GP8 uses 2 × 3 m, Umigame uses 1.5 × 3 m.
- The rider starts at a standstill, foot down, inside the box, and must finish
  **fully stopped with both wheel contact patches inside the box**.
- The timing sensor sits on the start line (the front edge).
- International GP course limits: **< 20 m wide, < 40 m long, start gate included.**
- **Gate variants found in the base figures** (see `reference/figures-catalogue.md`):
  - `box4`, a 4-cone box. The most common.
  - `box6-lanes`, a 6-cone box split lengthwise into 1 m start (S) and goal (G)
    lanes (GP-8, TUNA). Start and finish points differ.
  - `line2`, a start line marked by 2 cones only (Shiso).
  - Sizes range from 1 × 3 m (Ikkyukana) to 3 × 5 m (Satokana).

### 1.3 Reference courses (dimensioned)
**GP8** (8gp-world): two cones in line with the gate axis.
```
        B            12 m beyond A
        |
        A            3 m beyond gate front
      [   ]          gate 2 m wide × 3 m deep
```
The rider does 5 figure-eights around A and B and stops back in the box.

**Umigame GP** (umigame-gp, same cone layout for every class GP / GP2 / GP3):
```
            D              6 m beyond B/C line, on the axis
      B           C        6 m beyond A, ±3.5 m lateral
            A              4 m beyond gate front, on the axis
          [   ]            gate 1.5 m wide × 3 m deep
```
Each class's course is published as **3 consecutive panels** (1, 2, 3). Panel 1
starts with an arrow out of the gate. Panel 3 ends with an arrow into the gate.

**Base figures.** These are standard practice and competition layouts that riders
everywhere run and compare times on. Motogymkhana Ukraine publishes **16** of them
with schemes, descriptions and result tables:

> GP-8, Rotation GP, L GP, Umigame GP / GP2 / GP3, Shiso GP, Triangle GP,
> Satokana GP, Kota GP, Ikkyukana, High-Speed Switch & Link GP, Arrow GP,
> Double GP, TUNA GP, KAY GP

Every one is transcribed into spec coordinates, with gate type, cone positions,
panel count and best time, in **`reference/figures-catalogue.md`**. That catalogue
is the fixture source for §9.

### 1.4 How published schemes present the route (Umigame maps and the 16 base figures)
- A course is split into **N panels (1–5, most often 3–4)**, drawn side by side.
  Single-panel schemes use a **"×N" repeat** label (GP-8 ×5, TUNA ×5).
- **Every panel shows the full cone layout** at the same scale and orientation.
- Each panel shows only its part of the route. It starts at the previous panel's
  end point, marked with a small "Y"/tick tail, and ends with an **arrowhead**.
- **Colour changes within a panel** (cycling orange / blue / red) tell overlapping
  passes apart.
- **Crossings are drawn like a knot diagram:** the earlier pass has a gap where a
  later pass crosses it.
- Multiple laps around one cone are drawn as a **spiral** (offset concentric rings),
  so the lap count can be read.
- Panels end on straights, never in the middle of a turn.
- **Repeated passes on the same circle** are hand-drawn as parallel offset lines
  (Kota, Rotation, Satokana). At a constant R they would overlap exactly.
- **Panel start markers vary:** "Y" tail (Umigame, Rotation), "⊥" bar (Ikkyukana),
  dot (Arrow), "S"/"G" labels (Shiso, GP-8). Every scheme ends a panel with an
  arrowhead.
- **Direction cues vary:** colour changes, arrowheads along the line (Double 8,
  Shiso), or a two-colour knot style (Arrow).
- **Loops around empty space** appear in Shiso (panels 2–3) and Ikkyukana (panel
  3). These are turns about a point with no cone (§4.1, free pivots).

### 1.5 Turn radius by skill level (from the user's notes)
Around a single cone, the practical radius depends on rider skill and the bike's
mechanical minimum (wheelbase, steering lock):

| Level (class) | Typical R | Steering | Technique |
|---|---|---|---|
| Beginner (N / D) | **3.0–4.5+ m** | 50–70 % lock | Clutch/throttle feathering, upright posture |
| Intermediate (C) | **2.0–2.5 m** | 80–90 % lock | Counter-leaning, rear-brake drag, looking ahead |
| Advanced (A / B) | **1.2–1.8 m** | Full lock | Front trail-brake into self-steer, rear brake controls the radius |

- **Bike limit:** supermoto or pit bikes reach about 1.2–1.4 m. Middleweight street
  nakeds bottom out around 1.7–2.0 m even with a pro riding.
- **Common drill reference:** a painted 3 m circle (R = 1.5 m) around a cone.

Consequences for the app:
- **R presets:** Beginner 3.5, Intermediate 2.0 (default), Advanced 1.5.
- A **bike minimum radius** parameter, which R is validated against (§4.3).
- Layouts encode a skill level, and the validator shows when R is too large for one
  (`NO_TANGENT`). Example: Shiso's 4 m slalom is only rideable with R ≤ 2 m in
  centred mode, but up to about 3.6 m in graze mode (§4.1).
- **The cone is usually not the turn centre (user, v0.3).** Riders move the centre
  inward, into the track, to use a bigger radius, so the path almost touches the
  cone. This is *graze* mode, the default in §4.1.

---

## 2. Tech stack (recommendation)

| Concern        | Choice | Why |
|----------------|--------|-----|
| Build / lang   | **Vite + TypeScript** (strict) | Fast dev loop and type-safe geometry |
| UI chrome      | **React 19** | Large ecosystem. Panels and forms are simple. The core does not depend on the UI framework. |
| State / undo   | **Zustand** with immutable track snapshots | The track is small (< 100 cones), so undo is just a stack of snapshots |
| Rendering      | **Plain SVG** with our own pan/zoom (viewBox transform) | Vector output means the editor, print and export share one renderer. It prints sharply at any scale. One moving sprite is cheap. |
| Geometry / sim | **Pure TS modules, no DOM** | Unit-testable, and could later run in a worker |
| Tests          | **Vitest** (geometry, sim, paginator) and **Playwright** (later: e2e and visual snapshots of print panels) | |
| Print / export | CSS `@page` + browser print; **svg2pdf.js + jsPDF** for direct PDF download; per-panel PNG via canvas rasterisation | |
| Persistence    | localStorage autosave, JSON import/export, share link (lz-string compressed JSON in the URL hash) | No backend. Hosted as a static site (GitHub Pages or anywhere). |

Rejected: **Konva / Pixi / raw canvas**. Printable vector output is a core
requirement, and canvas would force a second renderer for print. **Three.js** is
out because the brief says no 3D.

---

## 3. Coordinate system & data model

- Units are **metres**. World origin is the **centre of the start line** (the gate's
  front edge).
- **+y** points down the course, away from the gate, and is drawn *up* on screen.
  **+x** is to the right when looking down the course. This matches how published
  schemes are dimensioned from the gate.
- Angles are radians, CCW-positive, internally. The UI shows degrees.

```ts
type Dir = 'L' | 'R';          // L = left turn: cone on the rider's LEFT, travel CCW (Adachi blue)
                               // R = right turn: cone on the rider's RIGHT, travel CW (Adachi red)

interface Gate {
  type: 'box4' | 'box6-lanes' | 'line2';   // default 'box4'
  x: number; y: number;        // centre of the front edge (start gate default 0,0)
  rotation: number;            // heading of the gate axis (default +y; TUNA is drawn sideways)
  width: number;               // default 1.5 (seen: 1–3)
  depth: number;               // default 3 (seen: 3–5; 0 for 'line2')
  startLane?: 'left' | 'right';   // 'box6-lanes' only, start gate only; the goal lane is the other one
}

interface Track {
  schema: 1;
  name: string;
  start: Gate;                 // always present
  finish?: Gate;               // optional; absent = finish in the start gate (user, v0.5)
  cones: { id: string; x: number; y: number; label?: string }[];   // labels auto A, B, C…
  pivots: { id: string; x: number; y: number }[];   // free turn centres with no cone (Shiso, Ikkyukana)
  route: {
    turns: {
      at: { cone: string } | { pivot: string };
      dir: Dir;
      extraLaps: number;                 // ≥ 0
      centre?: 'graze' | 'cone';         // cone turns only; default params.defaultCentre (§4.1)
      offsetAngle?: number;              // graze only: pinned direction cone→centre (rad); absent = auto (apex rule)
    }[];
    repeats?: { from: number; to: number; times: number }[];  // turns[from..to] ridden ×times (GP-8 ×5)
    printSplits?: number[];    // manual panel breaks: index of the straight after turn i
  };
  params: {
    turnRadius: number;        // R, metres, global constant, default 2.0 (Intermediate preset, §1.5)
    bikeMinRadius: number;     // default 1.4; R below this raises R_BELOW_BIKE_MIN
    coneClearance: number;     // c, default 0.6: graze distance and CONE_HIT threshold
    defaultCentre: 'graze' | 'cone';   // default 'graze'
    fluidity: number;          // f ∈ [0,1], default 0.5 (user): 0 = arcs + straights, 1 = smooth, always leaned (§4.7)
    grid: { step: number; snap: boolean };   // default 0.5 m, snap on
    sim: SimParams;            // §6
  };
  print?: {
    showPivots: boolean;       // default false (§7.2)
  };
}
```

`R` is the radius of the **bike's path** (the contact-patch line) around the cone
centre.

**Start and finish points, by gate type** (in the gate's local frame):
- `box4`: the box centre, (0, −depth/2).
- `box6-lanes`: the centre of the S lane and the centre of the G lane,
  x = ±width/4.
- `line2`: (0, −1), half a bike length behind the line.

**Finish gate (user, v0.5).**
- If `finish` is **absent**, the route finishes in the start gate, using that gate's
  finish point. That is the G lane for `box6-lanes`.
- If `finish` is **placed**, the route ends at that gate's finish point. It can be
  anywhere, at any rotation and of any type: UK-style separate goal boxes, or a
  goal at the far end of the area.
- The finish gate's `startLane` is ignored. A `box6-lanes` finish gate counts as a
  plain box.

Moving a cone, flipping a side or changing R recomputes everything derived
from the track. Only `Track` is stored. The path is never stored.

---

## 4. Route geometry (core, pure)

### 4.1 Primitives
A route is a chain of **turn circles** of radius **R**, each travelled in that
turn's direction. The circles are joined by **tangent lines**. In other words it is
a Dubins-style CSCSC… path with a single radius. Each circle's centre comes from its
cone in one of two ways.

**Turn-centre placement** (per turn, default `params.defaultCentre`):
- **`graze` (default).** The centre is moved inward, into the inside of the turn, by
  **R − c** from the cone. The cone sits inside the circle and the path passes it at
  exactly the clearance **c** (`coneClearance`, 0.6 m). This is how riders use a
  bigger radius while almost touching the cone.
- **`cone`.** The centre is on the cone, and the path passes at distance R. This
  suits rotations around a cone (Rotation GP spirals). With R = c the two modes are
  the same.
- **Pivots** are always the centre.

**Direction of the graze offset — the apex rule.** The cone touches the arc at the
arc's **midpoint**. So the centre lies on the bisector of the incoming and outgoing
tangent directions, on the inside of the turn.
- The tangents depend on the centres and the centres on the tangents. *As built
  (M1):* unknowns are the free turns' offset angles θ_k, and the residual is the
  angle between θ_k and the apex direction the chain implies.
  - Solved by **Newton's method** with a finite-difference Jacobian and a
    backtracking line search. The Jacobian is tridiagonal (each turn only sees its
    neighbours), so a Jacobian costs 3 residual evaluations.
  - **Continuation in radius** from c up to R, in adaptive steps. At r = c the
    centres sit on the cones, which gives an exact seed. A failed step halves the
    step size.
  - **Sweep continuity:** sweeps are tracked on the branch closest to the previous
    step, so they can't wrap from 0 to 2π mid-solve. A sweep that ends negative
    means the line no longer bends round the cone, which counts as failure.
  - A plain fixed-point iteration was tried first. It was unstable on slaloms.
  - Measured: GP-8 about 4 ms. A dense 60-turn route about 12 ms.
- If the offset is not converged or not resolvable, fall back to `cone` mode for
  that turn and add a `GRAZE_FALLBACK` issue.
- A pinned `offsetAngle` overrides the apex rule for that turn. The user drags the
  centre handle around the cone, on a circle of radius R − c.
- **Widening (as built):** each graze turn has a graze distance g ∈ [c, R] (cone to
  arc; the centre is R − g from the cone, g = R is cone-centred), normally c.
  - A pinned centre that breaks the line (missing tangents, or auto turns falling
    back), e.g. pulled in line with the cones onto the next turn's circle, moves
    towards its cone along the pinned direction. The smallest g that does as well as
    g = R is found by bisection (4 steps), re-solving the other graze turns each time.
    This runs in `buildPath`, so it follows the drag live.
  - Auto turns that still fall back after the graft step try g at 25 %, 50 % and
    75 % of the way from c to R before they go cone-centred.
  - A widened turn gets a `GRAZE_WIDENED` info issue. The handle stays at R − c on
    the pinned direction; a dot marks the actual centre.
- The touch point P − c·u, where u is the unit vector cone→centre, must lie inside
  the ridden arc. Otherwise the tangents would cut past the cone. Raise
  `GRAZE_OFF_ARC`.
- If R < c in graze mode, treat the turn as `cone` mode and raise an info issue.
- v2: an **"optimise line"** button that picks all offset angles to minimise run
  time or length under the clearance constraints, instead of the apex rule.

For consecutive turns *i → j*, with **turn centres** (not cones) at distance *D*:
| dir_i, dir_j     | Tangent  | Exists when | Length |
|------------------|----------|-------------|--------|
| same (L,L / R,R) | external | D > 0       | D |
| opposite         | internal (crossing) | D ≥ 2R | √(D² − 4R²) |

- Each turn produces an **arc** on its circle, from the incoming tangent point to the
  outgoing tangent point, in the turn direction.
  Sweep = normalised angle in [0, 2π) + 2π·extraLaps.
- A sweep near 0 means the rider grazes past the cone (shallow slalom). That is
  valid. Use ε = 1e-6 rad. Sweeps below ε count as 0, never as 2π.
- In graze mode, alternating slalom centres sit on opposite sides of the cone line.
  That makes D larger than the cone spacing s, so slaloms tolerate much bigger R.
  For a long slalom the limit is about R ≤ (s² + 4c²) / (8c): 3.63 m for s = 4,
  c = 0.6. In `cone` mode the limit is s / 2.
- The **same cone twice in a row** is not a tangent. It merges into one arc with an
  extra lap; the UI turns such a click into `extraLaps++`.
- **Start:** from the gate's start point (§3), take the tangent to the first turn
  circle that matches `dir`. If the start point is inside that circle
  (distance < R), the route is invalid.
- **Finish:** take the tangent from the last circle to the gate's finish point
  (§3).
- **Free pivots:** a turn can be centred on a pivot instead of a cone. The geometry
  is the same: radius R and the same tangent rules. Pivots are invisible on the
  tarmac. The editor draws them as a small "+". In print they follow the **"Show
  pivots"** checkbox (§7.2), which is off by default.
- **Repeat blocks:** `repeats` expands `turns[from..to]` ×times before the geometry
  runs. The block's last turn joins its first turn by the normal tangent rules. Print
  can draw the block once with a "×N" label (§7.2).

One model covers all common elements:
- **Slalom:** alternating L/R, sweep < 180° per cone.
- **U-turn:** sweep ≈ 180°.
- **270°+ turn / full loop:** large sweep or extraLaps.
- **Figure-eight:** alternating directions on two cones.
- **Loop around a whole cone group:** same-direction turns on the hull cones, joined
  by external tangents. In graze mode the result is a large rounded loop that skims
  each hull cone, close to how the hand-drawn schemes look.

### 4.2 Derived path representation
```ts
type Seg =
  | { kind: 'line'; a: Vec; b: Vec; len: number }
  | { kind: 'arc'; c: Vec /* turn centre */; r: number; a0: number; sweep: number /* signed */; len: number;
      turnIndex: number; cone?: Vec; touch?: Vec /* graze contact point */ };
interface Path { segs: Seg[]; length: number; issues: Issue[] }
```
Needs: sampling by arc length s → (pos, heading, curvature), and segment-to-segment
intersection (for the print crossings).

### 4.3 Validation (`issues`, shown in the editor and never blocking)
- `NO_TANGENT`: opposite-direction turns on cones closer than 2R. Show it in red on
  that segment and suggest "flip side or reduce R to < D/2".
- `CONE_HIT`: any segment passes within `coneClearance` of a cone that is not its own
  turn cone. Also raised if a turn's own cone comes closer than c − 1e-6, which
  should never happen when the apex rule has converged. Default clearance is 0.6 m: about 0.2 m of cone base plus 0.4 m, half the
  bike width. Applies to straights and arcs.
- `START_KINK`: the start straight deviates from the gate axis by more than 30°.
- `FINISH_ENTRY`: the finish straight doesn't cross the **finish gate's** front line
  between its corner cones with clearance. That is the start gate when no finish is
  placed.
- `OUT_OF_BOUNDS`: the course bounding box is ≥ 20 × 40 m (International GP limit).
  Info only.
- `START_INSIDE_CIRCLE`.
- `R_BELOW_BIKE_MIN`: R < `bikeMinRadius`. Info only.
- `GRAZE_FALLBACK`: apex iteration failed; the turn fell back to `cone` mode.
- `GRAZE_OFF_ARC`: a pinned offset puts the touch point outside the ridden arc.
- `GRAZE_WIDENED` (info): the turn grazes further than c from its cone so the line connects.

### 4.4 Lean
Steady-state lean angle θ = atan(v² / (g·R)). With a constant R, lean only depends on
speed through the turn (§6).

### 4.5 Clothoids
At f = 0, straight-to-arc transitions have an instant curvature jump. The sim smooths
it with `minTransition`. The fluidity slider (§4.7) replaces the earlier "clothoid
easing in v2" idea: at f > 0 the path is a clothoid spline.

### 4.6 Adachi auto-colouring (display option, only when unambiguous)
Colour each cone from the turns made around it, within a **scope**:
- All visits in the scope are L → blue. All are R → red.
- Add a yellow band if any visit in the scope sweeps > 270°.
- **Mixed directions → neutral.** This is normal, not an error: Shiso turns both ways
  around the same cone. No warning badge. An optional "split cone" style shows half
  red, half blue.
- Unvisited cones stay neutral. Gate cones and pivots always use their own style.
- Scopes:
  - **Editor:** the whole route.
  - **Print:** **per panel**, using only the visits in that panel. Inside one panel a
    cone is often unambiguous even when it isn't across the whole route, so print
    colours more cones. Each turn's direction is always readable from the arrowed
    line anyway.

### 4.7 Fluidity (user, v0.4)
A slider from **"Geometric"** (f = 0) to **"Fluid"** (f = 1):
- **f = 0:** fixed radius R plus straight tangents. This is the path from §4.1.
- **f = 1:** smooth arcs with no straights. Curvature changes continuously and the
  bike is always leaned, the way pros ride.

R becomes the **tightest allowed radius**, |κ| ≤ 1/R, at every f.

**Formulation.** One optimisation, where f only re-weights the objective:
```
minimise   J_f = (1 − f) · L / L₀  +  f · S / S₀  +  ε · L / L₀
where      L = path length
           S = ∫ (dκ/ds)² ds      (curvature change: a proxy for roll rate,
                                   since lean ≈ atan(v²κ/g))
           L₀, S₀ = values of the f = 0 path (normalisation)
           ε = 0.05               (keeps f = 1 compact; there is no outer boundary)
subject to |κ(s)| ≤ 1/R
           each turn passes its cone or pivot on the chosen side, ≥ c away
           (for pivots: winds round it at radius ≥ R)
           no other cone closer than c
           start pose at the start point, heading along the gate axis, κ(0) = 0
           (upright launch); end at the finish point
           optional area boundary (v2)
```
- Limits: as f → 0, the optimum is the shortest bounded-curvature path, which is
  bang-bang κ = ±1/R with straights (CSC). As f → 1, κ varies smoothly, like a
  clothoid spline, and a straight survives only as an isolated inflection point.
- **f = 0 is computed analytically** (§4.1, apex rule), so it stays exact and
  deterministic for tests and print.
- The solver at small f may find a slightly shorter line than the apex rule. It
  optimises the touch points instead of fixing them at the arc midpoint, so expect a
  small visible jump as the slider leaves 0. That is acceptable.
- This also delivers the "optimise line" idea from §4.1.

**Representation and solver (f > 0):**
- **Intrinsic clothoid spline.** κ is piecewise linear over N equal elements, with
  element length h about 0.25 m. h is itself a variable, so the total length can
  change.
- Variables: κ₀…κ_N, which take the |κ| ≤ 1/R bound as a box constraint, plus h.
- Positions come from integrating heading and curvature (exact Fresnel steps, or
  4th-order Runge–Kutta (RK4) per element).
- S = Σ (κ_{k+1} − κ_k)² / h, which is quadratic.
- **Side and clearance constraints** use a window [s_a, s_b] per turn, taken from
  the warm start. The signed lateral distance to the cone at the closest point in
  the window must be ≥ c, with the sign set by `dir`.
- **Solver:** an augmented-Lagrangian penalty with L-BFGS-B, written by hand (small,
  no dependencies). It is **warm-started** from the f = 0 path.
- **Continuation in f:** solving f = 0.6 starts from the cached f = 0.5 solution, so
  the line moves smoothly as the slider moves.
- Runs in a **Web Worker**. While dragging cones, the editor shows the f = 0 path
  instantly, then the fluid line fades in when ready.
- Budget: < 50 ms for GP-8, < 300 ms for the F4 dense layout.
- Failure handling: if the solver fails to converge, keep the last good line and
  raise a `FLUID_NOT_CONVERGED` issue.
- **Per-turn fluidity** override: v2.

**Effects elsewhere:**
- The sim reads κ(s) from whichever path is active (§6.1).
- Print draws whichever path is active. The header shows the f value.

**As built (M4b), deviations and details** (`src/fluid/`):
- **Elements are exact circular arcs** (κ piecewise constant), not clothoids: N equal
  elements of length h ≈ **0.5 m** (one global variable, so L can change). Chord =
  h·sinc(hκ/2), so positions are exact and the result is ordinary line/arc segments.
  κ_e = sin(z_e)/R makes |κ| ≤ 1/R implicit. The objective uses ε = 0.05 as above.
- **Multiple shooting:** one block per turn (split if longer than 8 m). Block start
  poses are variables and pose continuity is an equality constraint. This made the
  problem far better conditioned than integrating the whole path in one go.
- **Constraints** (augmented Lagrangian around a hand-written L-BFGS; analytic O(N)
  reverse-mode gradient, checked against finite differences in the tests):
  - finish pose: position, and heading into the finish gate (against its axis);
  - clearance ≥ c at every node **and at every element's exact arc midpoint**, with a
    margin h²/(32c) + 2 mm for the dip between checked points;
  - **turn windows:** the longest run of each turn where κ bends the turn's way
    (> 0.3/R), trimmed 10 % at each end. Inside it the anchor must stay on the inside
    of the heading (sin ≥ 0.1), and ≥ R from a free pivot. This keeps every lap on
    its cone.
- **Warm start:** the guidance line (a forward-integrated steering field around the
  f = 0 turn centres, `guidance.ts`) when f ≤ 0.5 and it reaches the finish cleanly;
  otherwise the f = 0 path. Warm curvatures are pulled inside 0.95/R, because at
  exactly ±1/R the sin parametrisation has zero gradient and the optimiser stalls.
- **Stopping:** constraint error < 1 mm and the objective changes < 0.1 % over an outer
  round (or 10 rounds of ≤ 300 L-BFGS iterations). Not converged → `FLUID_NOT_CONVERGED`
  (warn) and the line is still shown.
- **Worker** (`worker.ts`, `service.ts`): latest job wins; results are cached per
  (layout key, f), so undo and slider round-trips are instant; a new f continues from
  the cached solution with the nearest f (within 0.3). The layout key is the track
  without name, print settings, fluidity, sim and grid.
- **App:** the f = 0 path shows at once; the fluid line replaces it when ready. While
  only f changes, the previous fluid line stays until the new one arrives (no flicker).
  Layout and Preview modes show and simulate the fluid line. **Route mode edits the
  geometric line** (clicks, ghosts and turn arcs refer to it) and draws the fluid
  line as a faint dashed underlay.
- **Performance** (Node, one core): GP-8 0.55–0.7 s, Shiso slalom ≈ 50 ms, Rotation
  0.1–0.2 s. That is over the 50 ms budget for long courses, but it runs off the UI
  thread. Ideas if it matters: a banded (tridiagonal) preconditioner on the smoothness
  term, trig caching in the sweeps, WASM.


### 5.1 Canvas
- White background. Optional light grid (1 m minor, 5 m major) that adapts to zoom.
  Scale bar in a corner.
- **Zoom:** mouse wheel or pinch, centred on the cursor, range 0.5–200 px/m.
- **Pan:** drag on empty space, middle mouse, or Space + drag.
- **Fit-to-track** button (F).
- Cursor coordinates in metres in the status bar.

### 5.2 Modes (toolbar plus hotkeys)
1. **Layout** (1)
   - Click on empty space adds a cone. Drag moves a cone.
   - Grid snap is on by default. Hold Alt to bypass it. The grid step is configurable.
   - Select a cone to show its properties panel: **x, y numeric input in metres**,
     label, delete.
   - Optional "place relative to": Δx/Δy from another cone. This matches how schemes
     are dimensioned.
   - The gate is a rigid cone group: drag to move, handle to rotate. Numeric fields:
     type (`box4` / `box6-lanes` / `line2`), width, depth, x, y, rotation, start lane.
   - **"Place finish gate"** adds a separate finish gate, dropped where you click,
     with the same type and size as the start by default (a lanes gate becomes a
     plain box). Its axis points back at the course (towards the centroid of the
     cones, or the start gate if there are none), snapped to 90°, because the rider
     enters a finish through its front edge. It is drawn with a "G" label, a dashed
     outline, and is edited like the start gate.
   - Gate rotation is shown in degrees relative to the default heading (+y = 0°).
   - Keys: Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) undo/redo; Del deletes the selection;
     Esc clears selection and tool; G toggles snap; F or a double-click on empty space
     fits the view; Space or middle-drag pans; dragging on empty space also pans.
   - Every drag (cone, gate, rotate handle, slider) is one undo step. The track is
     autosaved to localStorage and restored on reload; Save/Open use `.track.json`.
   - Deleting the finish gate reverts to finishing in the start gate. The route
     preview's "finish from here" line always targets the current finish point.
2. **Route** (2)
   - The route always starts at the gate.
   - **Hover near a cone** shows a live preview. A ghost tangent runs from the current
     end of the route to that cone's circle, and a ghost arc continues to a neutral
     exit direction. A dashed "finish from here" line returns to the gate, so the
     closed lap is always visible.
   - **Side rule: click where you want the bike to go.** The side comes from where the
     cursor is relative to the cone, measured across the approach direction. Cursor on
     the right of the cone means passing on the right, which is a **left turn (L)**
     with the cone on the rider's left.
   - The preview flips live as the cursor crosses the approach line. Hotkey **Tab**
     forces a flip.
   - Clicking the same cone again adds an extra lap. **Shift + click** sets the lap
     count directly.
   - **Alt + click on empty space** places a free pivot and turns around it, using
     the same side rule. Used for loops beside a cone column (Shiso).
   - **Repeat:** select a range in the turn list and press "×N".
   - Invalid previews (§4.3) draw red and dashed, with the reason in a tooltip.
   - **Backspace** removes the last turn.
   - Clicking an existing turn's arc selects it: flip direction, change laps, delete,
     insert before, or toggle **graze / cone-centred** (hotkey **C**).
   - A selected graze turn shows its **centre handle (+)**. Dragging it moves the
     handle around the cone and pins `offsetAngle`; double-click returns it to auto.
     The touch point is marked with a small tick.
   - Turn list sidebar: `1. A L`, `2. C R ×2`, …, with the issue icons.
   - **As built (M3), deviations and details:**
     - The candidate is the nearest cone or pivot within 3 m (or 40 px) of the cursor.
       The approach for the side rule runs from the anchor before the insertion
       point (or the start point).
     - **Ctrl/Cmd + click** on an arc selects its turn. A plain click always adds a
       turn: graze arcs pass within c of the cones, so plain arc-clicking would
       collide with "click near a cone". The turn list is the main way to select.
     - Clicking the anchor of the turn just before the insertion point adds a lap
       (same direction). Laps are set exactly in the turn editor (no Shift+click).
       To avoid accidental laps, that anchor only counts within 0.8 m (or 16 px) of
       the cursor, otherwise the nearest other cone is taken, and a click within
       500 ms of adding a turn never adds a lap (double-clicks).
     - A **pivot** turns towards the side it is placed on, relative to the heading
       at the insertion point (previous anchor minus the one before it, or the
       start gate's axis). Pivots snap to the grid. Besides Alt+click there is a
       **Pivot** tool button, because many Linux window managers take Alt+drag.
       Pivots can be dragged in Route mode; a pivot no turn uses is deleted.
     - **Insert before** (turn editor) sets an insertion cursor shown in the list;
       clicks then insert there and the cursor advances. Esc or "Back to the end"
       returns to appending. Backspace removes the turn before the cursor.
     - Keys: X flips the selected turn (drops a pinned centre), C toggles graze /
       cone-centred, Del/Backspace deletes the selected turn(s), Tab flips the
       candidate.
     - Range: Shift+click in the list selects a range for "Repeat ×N" (replaces
       overlapping blocks) or deletion. Insertion shifts repeat blocks and print
       splits.
     - The ghost turns red when the candidate adds an error or warning (e.g.
       `CONE_HIT`); the status bar shows the reason. Cones named by issues get a
       red ring. Chevrons every 3 m show the direction of travel.
3. **Preview / Animate** (3): §6.

### 5.3 Global controls
- **R slider** (1.0–6.0 m, step 0.1). Changes re-render live.
- **Skill presets** set R: Beginner 3.5 / Intermediate 2.0 / Advanced 1.5 (§1.5).
- **Fluidity slider**, "Geometric ↔ Fluid" (§4.7). It shows the length, the lean
  changes and the simulated time live, so the trade-off is visible.
- Bike minimum radius field. Cone clearance c field (0.3–1.0 m).
- Default centre mode for new turns: graze / cone.
- Track name. New / Open (JSON) / Save (JSON) / Share link.
- Undo/redo (Ctrl+Z / Ctrl+Shift+Z) across all modes.
- Toggles: Adachi colours, grid, cone labels, distance annotations.

### 5.4 Annotations
In Layout mode, clicking two cones adds a dimension line (distance in metres).
Dimension lines are stored in the track and appear on the setup sheet (§7.4).

---

## 6. Animated preview

### 6.1 Speed profile
A standard forward/backward pass over the path's curvature:
```ts
interface SimParams {
  maxLeanDeg: number;     // default 45  → a_lat = g·tan(θmax)
  accel: number;          // default 4.0 m/s²
  brake: number;          // default 6.0 m/s²
  vMax: number;           // default 12 m/s (≈43 km/h, 1st–2nd gear)
  leanRateDeg: number;    // default 180 °/s; roll-rate limit (also caps speed, see below)
  minTransition: number;  // default 0.3 m; κ-step smoothing for the sim on f = 0 paths
}
```
- Curvature speed limit: v_κ(s) = min(vMax, √(a_lat / |κ(s)|)). On an R-arc this is
  √(a_lat·R). Example: R = 2 m and 45° lean gives 4.4 m/s ≈ 16 km/h.
- **Roll-rate speed limit.** This is what makes fluidity matter. At speed v, lean
  rate ≈ (v³/g)·|dκ/ds|·cos²θ ≤ leanRate, so
  v ≤ (leanRate·g / |dκ/ds|)^(1/3).
  - The f = 0 path has curvature steps. For the sim only, those steps get minimal
    transitions (κ ramps over `minTransition` = 0.3 m) so the limit stays finite.
  - Result: abrupt flips force the bike to slow down, and smooth lines carry speed.
    This is the pro behaviour the slider should reveal.
- Line limit: vMax.
- Forward pass applies accel, backward pass applies brake. The run starts and ends
  at v = 0, because it starts from a stop and must stop in the box.
- Output arrays: s, t, v, lean. They give the estimated run time, which is shown in
  the HUD.
- **Calibration against real times.** The catalogue lists the best approved time for
  each base figure (GP-8 is 25.27 s).
  - A rough hand estimate with the defaults above (R = 1.5) gives about 36 s for
    GP-8, so the defaults model a club rider, not an elite one.
  - Provide **sim presets**: Club (the defaults), and Elite (about maxLean 52°,
    accel 7, brake 8.5, to be tuned).
  - If Elite still can't approach the records, raise the arc speed limit for tight
    rotations, because full-lock pivoting beats steady-state cornering. Test S5
    tracks this.

### 6.2 Playback
- Play/pause, a timeline scrubber in time, speed 0.25× / 0.5× / 1× / 2× / 4×.
- Camera follow toggle.
- HUD: time, speed in km/h, lean in degrees, current turn number.
- Optional trail: the path already ridden is solid, the rest is faded.
- Speed heatmap overlay on the path (option).

### 6.3 Sprites (2D only)
- Top-down generic motorcycle with rider, about 2.1 m long, scaled to world metres.
  It is anchored at the contact-patch line and rotated to the path heading.
- **Sprite sheet indexed by lean:** frames at 0°, ±10°, ±20°, ±30°, ±40°, ±50° (11
  frames). Each frame is a distinct drawing. Viewed from above, lean shows as the
  rider's body and helmet shifting toward the inside of the turn, the bike outline
  narrowing, and the bars turning.
- The nearest frame is used. Crossfading between adjacent frames is optional.
- Lean direction is the sign of the curvature: L turns lean left.
- **Posture variants** (optional second sprite row):
  - "Lean-with": rider in line with the bike, for fast sweeps.
  - "Counter-lean": bike pushed down, rider's body upright or to the outside, for
    tight low-speed rotations (§1.5).
  - Selection: counter-lean when v < about 5 m/s and R ≤ 2.5 m.
- **Asset pipeline:** `tools/gen-sprites.ts` generates the frames as SVG. It draws
  the bike as stacked 2D layers (tyres, frame, tank, seat, bars, rider torso,
  helmet). Each layer has a nominal height h and is shifted sideways by h·sin θ for a
  frame. This is offline 2D projection math, not runtime 3D.
- The script outputs `public/sprites/bike.svg` (a symbol sheet) and a PNG atlas.
  Hand-drawn art can replace them later under the same frame contract: same count,
  same angles, same anchor.
- **As built (M4, revised):**
  - The canvas draws PNG sprite sheets (`src/assets/bikes/<id>/sheet.png` +
    `bike.json`, format in `tools/sprites/contract.mjs`: 3 × 2 cells of 512 px, left
    leans 0–50°, right leans mirrored), picked in the Preview panel's Bike selector.
    Preview only: no export draws the bike.
  - `node tools/gen-sprites.ts` builds the default "Classic" sheet from a small 3D
    model (superellipsoid parts, torus tyres): the front end steers about the raked
    axis (0.5 × lean, gymkhana-tight), the rider hangs off, then the model is leaned
    about the ground line and projected from above with flat shading and per-part
    outlines. It renders the sheet through Chromium, and also writes
    `sprites/reference/bike-3d.svg`, the silhouettes in `sprites/template.png`.
  - Other bikes are made with an image model from that template and imported with
    `npm run sprites:import` (see `sprites/README.md`).
  - Posture variants (counter-lean) are not drawn yet.

### 6.4 As built (M4)
- `src/sim/speed.ts`: κ is box-filtered over `minTransition` (exact, via the
  integral of κ), then the limits and the two passes run on a 5 cm grid. A final loop
  lowers the local cap wherever the full lean rate (including the 2·v·a·κ term from
  speed changes on a curve) still exceeds `leanRate`, so S7 holds exactly.
- Lean is the steady-state θ = atan(v²κ/g), + = left.
- Preview mode (3): play/pause (Space), 0.25–4× speed, scrubber, camera follow, trail
  (solid ridden part), speed colours (heatmap), HUD (time, km/h, lean, turn n/N).
  Rider-model fields (preset Club/Elite or custom values) are stored in the track
  and are undoable.
- S5 first report (GP-8, f = 0): Club 39.2 s (R 1.5) / 40.2 s (R 2); Elite 33.1 s /
  34.3 s, against the 25.27 s best time (+31 % for Elite). Expected: on the f = 0 path
  every line↔arc transition caps speed by the roll-rate limit. M4b's fluid line
  should close much of the gap; recalibrate then.
- S6 waits for M4b (it needs the fluid path).

---

## 7. Printing / export

### 7.1 Panel splitting (automatic, overridable)
Goal: each panel's part of the route stays readable on its own.
- Candidate break points are the **midpoints of straights**, never inside an arc.
- **Greedy:** keep adding turns to the current panel while its readability cost stays
  under the limits. Then break at the last candidate point.
- Readability cost of a panel's sub-path:
  - **Self-crossings:** count. Default limit 3.
  - **Overdraw:** sampled length that runs within 0.6 m of an earlier non-adjacent
    part of the same panel. Default limit 4 m. This catches parallel re-runs.
  - **Cone revisits:** the same cone visited twice in a panel adds +1 crossing to
    the cost.
- **Balancing:** after the greedy pass gives N panels, a DP over the break points
  minimises the maximum panel cost for that N.
- **Manual override:** in print preview, click a straight to toggle a break. Manual
  breaks are stored in `route.printSplits`. "Auto" resets them.

### 7.2 Panel rendering (matches the published style, §1.4)
- Full cone layout and gate in every panel, at the same scale, orientation and crop
  for all panels of a course.
- Route part drawn with a 3-colour cycle (default orange, blue, red). The colour
  changes at the midpoint of each straight.
- **"B&W friendly"** toggle: line styles (solid / dashed / dotted) as well as hues.
- **Knot-style crossings** come for free: draw segments in route order, each with a
  wider white "casing" stroke under it, so later passes cut a gap in earlier ones.
- **Multi-lap turns** draw as a spiral. Each extra lap is offset outward by
  0.25 m × lap. This is visual only, and a small "×N" badge is added.
- **Parallel-pass offsetting** applies the same rule more generally. Where two passes
  in one panel run along the same circle or line (within 0.3 m), later passes are
  drawn offset by 0.25 m, like subway-map lines. Kota panel 1 is the reference case.
- **Repeat blocks** can be drawn once with a "×N" label (GP-8, TUNA style) instead
  of being expanded.
- **Panel start marker style** (option): "Y" tail (default), "⊥" bar, dot, or S/G
  labels. Panels end with an arrowhead (last panel: into the gate).
- **Direction cue style** (option): colour cycle (default), arrowheads along the
  line, or two-colour knot.
- Big panel number in a corner.
- Option: the previous parts of the route drawn in faint grey for context. Off by
  default, to match the published style.
- Cones are labelled (A, B, …), with Adachi colours if that option is on. Colours
  are computed per panel (§4.6).
- **"Show pivots" checkbox** (print options, **off** by default, matching the
  published schemes).
  - When on, each free pivot is drawn as a faint grey "+" with a small label (P1,
    P2, …), and listed in the setup sheet's coordinate table so crews can chalk it.
  - The setting is stored with the track (`print.showPivots`).

### 7.3 Page layout
- Paper A4 or Letter, landscape or portrait. Panels per page: 1, 2, 3 (default,
  side by side as in the Umigame maps), 4 or 6.
- Header: track name, date, R, cone count, estimated run time. Footer: scale bar,
  page x/y.
- Output targets:
  - **Print** via browser print and `@page` CSS.
  - **PDF download** via svg2pdf.
  - **PNG per panel and one combined PNG strip**, the format used for sharing in
    messengers.
  - **SVG.**

### 7.3b As built (M5)
- **Print mode (4):** pages render on screen exactly as printed; options (paper A4 /
  Letter, orientation, 1/2/3/4/6 panels per page, B&W line styles, earlier route in
  grey, show pivots, setup sheet) are stored in `track.print` and are undoable.
- **Splitting** (`print/paginate.ts`): candidates are straight midpoints on the f = 0
  path, turn boundaries on a fluid path. Crossings count only at > 20° (laps on one
  circle cross numerically at grazing angles); overdraw counts only near-parallel
  passes, and never between laps of the same turn (they are meant as a spiral).
  Greedy count, then DP balancing. Clicking a dot on a panel toggles a break; the
  first click turns the automatic breaks into manual ones (`route.printSplits`,
  source-turn indices; `[-1]` = one panel). "Back to automatic" clears them.
- **Rendering** (`print/PrintSheets.tsx`): inline SVG attributes only, so the same
  markup prints, exports and rasterises. Colour runs change at each break candidate;
  white casings give knot-style crossings; start dot, end arrowhead, ×N badge for
  multi-lap turns, panel number, header (date, R, cones, length, Club-sim time,
  fluidity), footer (scale bar, page n/N).
- **Output:** browser print (`@page` size from the settings; the sidebar is hidden),
  one SVG with all pages, a PNG strip of all panels and a PNG per panel (≈ 150 dpi).
  **PDF:** via the print dialog's "Save as PDF"; svg2pdf is not used.
- **Not yet:** multi-lap spirals and parallel-pass offsetting (drawn overlapping, with
  the ×N badge), repeat blocks drawn once, start-marker / direction-cue style options,
  dimension lines on the setup sheet (M6).

### 7.4 Setup sheet (optional first page)
For the people placing cones on the tarmac:
- Layout drawing with a 1 m grid, cone labels, and the user's dimension lines.
- **Coordinate table:** label, x, y, plus distance and bearing from the gate centre
  line. The origin is explained in a single line.

---

## 8. Project structure
```
src/
  geometry/   vec.ts, tangents.ts, route.ts (Track → Path), sample.ts, intersect.ts, validate.ts
  sim/        speedProfile.ts, lean.ts
  model/      types.ts, schema.ts (versioned load/migrate), defaults.ts, fixtures/
  print/      paginate.ts (split + DP), renderPanel.tsx, pageLayout.tsx, export.ts
  editor/     Viewport.tsx (pan/zoom SVG), layers/, tools/ (layout, route), panels/
  anim/       Player.tsx, sprites.ts
  app/        store.ts (zustand + undo), App.tsx, strings.ts (UI text: strings.en.ts / strings.uk.ts), i18n.ts
tools/        gen-sprites.ts
tests/        geometry/, sim/, print/, fixtures/*.track.json
```

---

## 9. Test cases

All fixtures use the coordinate convention from §3. Default R = 2.0 m unless stated.
Layouts for all 16 base figures are in `reference/figures-catalogue.md`. Each becomes
a `tests/fixtures/<name>.track.json` layout fixture. Routes are added as the user
transcribes them in the editor (M3).
Gate = 1.5 × 3 unless stated, so the start/finish point is (0, −1.5).

### 9.1 Geometry unit tests (analytic)
| # | Case | Setup | Expect |
|---|------|-------|--------|
| — | *G1–G12 use **cone-centred** mode, so the values are closed-form. Graze tests follow.* | | |
| G1 | External tangent | Cones (0,0), (0,12), both L | Tangent length 12. Oval lap = 2·12 + 2π·2 = **36.566 m** |
| G2 | Internal tangent / figure-eight | Same cones, L then R | Tangent length √(144−16) = **11.314**. Arc sweep each = π + 2·asin(4/12) = **3.8212 rad**. Lap = **37.912 m** |
| G3 | Degenerate internal | D = 2R exactly (cones 4 m apart, R = 2) | Tangent length 0, valid, no NaN |
| G4 | Impossible internal | D = 3 < 2R, opposite directions | `NO_TANGENT` on that segment. The other segments still compute. |
| G5 | Slalom | 5 cones at y = 5,10,15,20,25, alternating L/R | Middle-cone sweep = 2·asin(0.8) = **1.8546 rad (106.3°)**. Tangent length **3.0** |
| G6 | Slalom grazing | Same, R = 2.5 | Tangent lengths 0. Valid. |
| G7 | Slalom invalid | Same, R = 3 | `NO_TANGENT` ×4 |
| G8 | Extra laps | Single cone (0,6), L, extraLaps = 2 | Arc length increases by exactly 2·2πR = 25.133 |
| G9 | Same cone twice | Turns [A L, A L] | Normalised to [A L ×1]. The UI click creates this. |
| G10 | Start inside circle | Cone at (0, −0.5) | `START_INSIDE_CIRCLE` |
| G11 | Sweep ε | Turn whose in/out tangent points coincide | Sweep 0, not 2π |
| G12 | Side-from-click | Approach heading +y, cone (0,10), click (+0.5, 10) | dir = L (bike passes on the right of the cone) |
| G13 | Graze oval | Cones (0,0), (0,12), both L, graze, R = 2, c = 0.6. Tested as a closed loop (geometry core supports `closed: true` for tests) | By symmetry the centres are (0, 1.4) and (0, 10.6). Lap = 2·9.2 + 2π·2 = **30.966 m**. Apex points (0, −0.6) and (0, 12.6) |
| G14 | Graze figure-eight | Same cones, L then R, graze, closed loop | Centres on the axis at distance D = 9.2. Tangent length **8.285**. Sweep = π + 2·asin(4/9.2) = **4.0412 rad**. Lap = **32.735 m** |
| G15 | Graze apex property | Any converged graze turn | Distance from the cone to the path = c (±1e-6), attained at the arc midpoint |
| G16 | Graze slalom limit | 9 cones at 4 m spacing, alternating, c = 0.6 | Valid at R = 3.0. `NO_TANGENT` at R = 4.0 (limit ≈ 3.63). In cone mode, `NO_TANGENT` already at R = 2.1 |
| G17 | Mode equivalence | Graze with R = c | Same path as cone mode with R = c |
| G18 | Convergence | Every fixture route in graze mode | Converges in < 100 iterations with no `GRAZE_FALLBACK` |
| G20 | Separate finish gate | Start `box4` at the origin, finish `box4` at (5, 0), same rotation (UK side-by-side style). One turn around a cone at (2.5, 8) | The path ends at (5, −1.5). `FINISH_ENTRY` is checked against the finish gate. Removing `finish` makes the path end at (0, −1.5) |
| G21 | Lane finish | Start `box6-lanes`, start lane right, no finish placed | The path starts at (+w/4, −d/2) and ends at (−w/4, −d/2) |
| G19 | Pinned offset | Pin `offsetAngle` so the touch point leaves the arc | `GRAZE_OFF_ARC` |

### 9.2 Reference course fixtures
**F1 — GP8** (`gp8.track.json`)
- Gate 2 × 3 `box6-lanes`, start lane right. A = (0, 3), B = (0, 15).
- Route: `A L, B R, A L, B R, A L, B R, A L, B R, A L, B R, A L`. That is 5 figure-
  eights, out of the S lane on the right of A and back into the G lane on the left
  of A.
- The direction is **confirmed** by the official 8の字GP scheme (`figures-ua/GP-8…`),
  which also says "S and G may be swapped" (the mirror route).
- Also expressible as `A L` + repeat(`B R, A L`) ×5.
- Expect, in **cone-centred** mode:
  - No issues at R = 2.
  - The distance along the path between consecutive visits to A is **37.912 m**
    (= G2).
- Expect, in **graze** mode: the lap between visits to A converges to the G14 value,
  **32.735 m**, in the steady laps.
  - Final straight lands in the gate.
- **F1b:** the route `B R, …` (skip A at the start) must raise `CONE_HIT` on A. The
  start straight passes 0.545 m from A, inside the 0.6 m clearance. This is a validator regression test.

**F2 — Umigame layout** (`umigame.track.json`)
- Gate 1.5 × 3. A = (0, 4), B = (−3.5, 10), C = (3.5, 10), D = (0, 16).
- Layout checks:
  - The bounding box fits the 20 × 40 limit.
  - Setup sheet distances: A→B = A→C = √(3.5² + 6²) = **6.946 m**. B→C = 7 m.
    A→D = 12 m.
- Routes **F2-GP, F2-GP2, F2-GP3** are transcribed from the published 3-panel maps.
  *They are to be entered in the editor once M3 works and confirmed by the user;
  the hand-drawn knot diagrams are ambiguous to transcribe blind.*
- Properties to assert once transcribed:
  - Paginating each route gives **3 panels** (the split DP should agree with the
    published breaks).
  - GP panel 3 contains a multi-lap turn on A.
  - GP3 panel 3 contains multi-lap turns on B and C.
  - GP / GP2 panel 2 contain a loop around the whole group, which tests the
    hull-turn modelling.

**F5 — Shiso GP** (`shiso.track.json`): gate `line2`, cones (0, 4), (0, 8), (0, 12),
(0, 16).
- Panel 1, an alternating slalom up and back:
  - Cone mode: valid at R = 2.0 (degenerate, tangent length 0) and at 1.5;
    `NO_TANGENT` at R = 2.1.
  - Graze mode: valid at R = 2.0 and 3.0.
- Panels 2–3 need **free pivots** beside the column.
- Expected pagination: 5 panels.

**F6 — TUNA GP** (`tuna.track.json`): gate 2 × 5 `box6-lanes`. A (0, 3), B (0, 12),
C (−4, 15), D (4, 15).
- Route: repeat(oval A–B joined by a crossing to an oval C–D) ×5.
- Checks: B→C = 5 m exactly. Lane start and finish points. Rendered with gate
  rotation 90° in a separate test.

**F7 — Kota GP** (`kota.track.json`): gate 2 × 3. Cones (0, 3), (0, 7), (0, 11),
(0, 15).
- Panel 1 has growing loops that all pass the same circle around A.
- Assert the parallel-pass offsetting yields ≥ 3 distinct offset lanes there, and
  that P2 (concatenation) still holds on the un-offset geometry.

**F8 — L GP** (`l-gp.track.json`): gate 1.5 × 3. Cones (0.75, 5), (0.75, 10),
(−4.25, 10). The cone column is off the gate axis.

**F3 — Generic championship elements** (synthetic)
- Gate 1.5 × 3.
- Elements: a 5-cone slalom at 5 m spacing, a figure-eight at 9 m, and a > 270° turn
  on one cone.
- Expect:
  - The Adachi auto-colour marks that cone with a yellow band.
  - Slalom cones alternate red/blue.
- **F5 (Shiso) colour check:** cones turned both ways across the route are neutral in
  the editor. In print, each panel colours the cones that are unambiguous within that
  panel.

**F4 — Edge layout:** 40 cones in a dense grid with a long route of about 60 turns.
- Performance budget: full recompute of path, sim and pagination in < 16 ms for
  interactive editing.
- Pagination yields ≥ 4 panels.

### 9.2b Fluidity tests
| # | Case | Expect |
|---|------|--------|
| FL1 | f = 0 | Identical to the analytic path (§4.1). Bit-exact, with no solver involved |
| FL2 | f = 0.01, GP-8 and Umigame layouts | Length ≤ apex-rule length, and within 3 % of it. κ is near bang-bang |
| FL3 | f = 1 | No straights: total length with \|κ\| < 0.02 m⁻¹ is < 0.5 m per inflection. κ continuous (max \|Δκ\| per element ≤ 2·h·max\|κ'\|). *As built:* ∫κ'² does not penalise a straight, so the test requires the longest straight between turns < ½ of the f = 0 tangent lines, and \|Δκ\| per element < 0.5/R |
| FL4 | Any f | Constraints hold within tolerance: clearance ≥ c − 1e-3, \|κ\| ≤ 1/R + 1e-6, correct side for every turn, start and finish poses met |
| FL5 | Sweep f = 0 → 1, step 0.1, GP-8 | L non-decreasing and S non-increasing in f. *As built:* with continuation, within solver tolerance (L may dip ≤ 0.3 m, S may rise ≤ 5 %) |
| FL6 | GP-8 figure-eight, f = 1 | Point symmetry about the midpoint between the cones, within 1e-3 m. *As built:* L around A and R around B is **mirror**-symmetric about the bisector (a point reflection keeps the turning sense). Tested on the closed loop, within 0.1 m: the f = 1 objective is very flat in loop size |
| FL7 | Continuation | Moving the slider in 0.05 steps never jumps more than 0.5 m in Hausdorff distance between consecutive solutions (f > 0) |
| FL8 | Performance (worker) | GP-8 < 50 ms. F4 dense < 300 ms. The UI thread never blocks for more than 16 ms. *As built:* reported, not asserted; see §4.7 as built |

### 9.3 Sim tests
| # | Case | Expect |
|---|------|--------|
| S1 | R = 2, maxLean 45° | v_arc = √(9.81·2) = **4.429 m/s**. Lean = 45° on the arcs |
| S2 | Run endpoints | v(0) = v(end) = 0 |
| S3 | Accel/brake bounds | dv/ds respects the accel/brake limits everywhere (numeric tolerance) |
| S4 | Lean rate | \|dθ/dt\| ≤ leanRate at line↔arc transitions |
| S6 | Fluidity pays off | With the roll-rate limit on GP-8 (Elite preset, R = 1.5): simulated time at some f* in (0, 1] is below the time at f = 0. Report f* |
| S7 | Roll-rate bound | \|dθ/dt\| ≤ leanRate everywhere on the simulated run |
| S5 | Calibration (report, not pass/fail at first) | Elite preset, Advanced R: simulated time vs best time for each transcribed base figure. Target within ±15 %, starting with GP-8 (25.27 s). |

### 9.4 Print tests
| # | Case | Expect |
|---|------|--------|
| P1 | Break points | All breaks fall on straights |
| P2 | Panel concatenation | The panels joined back together give exactly the full path, no gaps or overlaps |
| P3 | Same transform | All panels of one course use the same scale and crop |
| P4 | Manual split persistence | Survives a save/load round-trip |
| P5 | Visual snapshots (Playwright) | F1 and F2 panels at A4 / 3-up. *As built:* the smoke test renders GP-8 pages, toggles a break, downloads SVG and the PNG strip, and checks print media; screenshots are reviewed by eye |

---

## 10. Milestones
1. **M0** Scaffold: Vite + React + TS + Vitest, lint, CI.
2. **M1** Geometry core and validation, with G-tests and the F1 / F3 fixtures passing
   headless.
3. **M2** Editor layout: viewport pan/zoom, grid/snap, cones, gate, numeric
   properties, undo, JSON save/load.
4. **M3** Route mode: live hover preview, side-by-click, laps, turn list, issues
   overlay, R slider. The user transcribes the Umigame routes (F2) here.
5. **M4** Sim with roll-rate limit, sprite generator, animated preview.
   **M4b** Fluidity solver in a worker, slider, FL tests.
6. **M5** Print: paginator, panel renderer, page layout, PDF/PNG/SVG export, setup
   sheet.
7. **M6** Polish: Adachi auto-colour, share links, dimension lines, B&W mode.

*As built (after M5):* a user manual, `docs/manual/MANUAL.md`, is shown in the app over the
canvas (**?** button, `?` or F1; Esc closes) and opens at the current mode's section. Its
diagrams are drawn by `tools/manual/figures.tsx` with the geometry code, and its screenshots
are taken by `tools/manual/shots.mjs`, so both can be regenerated when the app changes.
A Ukrainian manual, `docs/manual/MANUAL.uk.md`, with its own figures and screenshots in
`docs/manual/img/uk/`, is shown when the UI is in Ukrainian.

Free pivots, repeat blocks and gate types are in v1 scope: M1 covers the geometry
and M3 the UI.

v2 candidates: gates / line-touch / foot-OK / boundary elements (full Adachi set),
per-turn fluidity override, an "auto-fluidity" button that picks
the f minimising simulated time, area boundary constraint, multiple routes per
layout (classes), UI localisation.

---

## 11. Open questions
1. ~~R default / definition~~ Settled. R is the radius of the bike's path around
   the **turn centre**. That centre sits inward of the cone in graze mode (v0.3),
   with presets Beginner 3.5, Intermediate 2.0, Advanced 1.5.
1a. **Graze defaults.** Graze for every turn, or automatically cone-centred for
   multi-lap rotations (extraLaps ≥ 1)? Is c = 0.6 m (cone base plus the leaned
   bike's overhang) right?
1b. **Offset direction.** Apex rule (cone at the arc midpoint) for v1, with
   "optimise line" later. Does that match how the line is actually ridden, or do
   riders bias the contact point earlier or later (for example, touching the cone
   late to get a faster exit)?
2. ~~Side rule~~ Confirmed intuitive (user). Cones are painted from the trajectory
   only when unambiguous; cones with mixed directions stay neutral (§4.6).
3. ~~Constant R vs per-turn radius~~ Resolved by the **fluidity slider** (user,
   §4.7). R is the tightest radius; sweeps get larger and smoother as f rises. A
   per-turn radius is no longer planned. **Default f = 0.5** (user). Until the solver
   lands (M4b), f > 0 falls back to the f = 0 path, with an info chip in the UI.
4. ~~Gate~~ Resolved (user): the finish gate can be placed anywhere. If none is
   placed, the route finishes in the start gate (§3).
5. ~~More figures~~ Shiso and 15 other base figures are now in the catalogue. Pita GP
   is still missing.
6. ~~UI language~~ Resolved (user): English only for v1; **Ukrainian added** after M5.
   No i18n library: `src/app/i18n.ts` picks the language once at start-up (saved choice,
   else the browser's), switching saves it and reloads. Issues carry `args` so the UI
   formats them in its language; the geometry's English `message` stays as the fallback.
7. ~~Free pivots in print~~ Resolved (user): a "Show pivots" checkbox, off by
   default (§7.2).

---

## Sources
Local copies are in [reference/](reference/README.md).

- MCF / Moto Gymkhana Association UK, Regulations 2014 (Adachi system, box sizes, penalties) — http://www.motogymkhana.org/wp-content/uploads/2014/01/Moto-Gymkhana-Regulations-2014.pdf
- GP8 World: course setup, 12 m / 3 m / 2 × 3 m box — https://sites.google.com/view/8gp-world/how-to-set-up-the-course
- Umigame GP: regulation and all-course maps (3-panel format, 4 m / 6 m / ±3.5 m layout) — https://sites.google.com/view/umigame-gp/regulation, https://sites.google.com/view/umigame-gp/about/all-course-map
- International Gymkhana GP and Base Figures regulations (Google Docs; 4-cone gate, 20 × 40 m limit, figure ladder) — https://docs.google.com/document/d/1z1DHoVs4zsAwmSEQxxRgGpL0vKaeqICz4s8OLOm3IOY, https://docs.google.com/document/d/1Z9Wapr3NuLRJ9YuOCqdOqnUQiHjDyz8fZugH6G8s1cI
- Motogymkhana Ukraine: base-figure competitions (16 schemes, descriptions, best times) and base-figure rules — https://www.motogymkhana-ukraine.org.ua/motogymkhana-base-figure-competitions/, https://www.motogymkhana-ukraine.org.ua/rules-basic/
- User-supplied notes on turn radius by skill level (§1.5)
- Wikipedia, Gymkhana (motorcycle) — https://en.wikipedia.org/wiki/Gymkhana_(motorcycle)
