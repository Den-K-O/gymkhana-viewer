# Gymkhana Track Builder: user manual

Gymkhana Track Builder lets you lay out a moto-gymkhana course and describe the line through it, turn by turn. You can watch a rider model run it with a lap time, then print it as course sheets. Everything happens in the browser and nothing is uploaded. Your track is saved in the browser as you work, and you can save it to a file at any time.

The app has four modes, one per step of the job:

| Mode | Key | What you do there |
|---|---|---|
| [Layout](#layout-mode) | <kbd>1</kbd> | Place the start gate, the cones and an optional finish gate. |
| [Route](#route-mode) | <kbd>2</kbd> | Click around the cones to build the line, turn by turn. |
| [Preview](#preview-mode) | <kbd>3</kbd> | Watch the run, see speed and lean, and get a lap time. |
| [Print](#print-mode) | <kbd>4</kbd> | Split the route into readable panels and print or export them. |

> **Help is always one key away.** Press <kbd>?</kbd> or <kbd>F1</kbd>, or click the **?** button next to the app title. The manual opens at the section for the mode you are in. <kbd>Esc</kbd> closes it.

## Quick start

1. **Load an example.** Pick one from **Load example…** in the sidebar, for example *GP-8*. The app opens with GP-8 the first time you use it.
2. **Look at the route.** Press <kbd>2</kbd> for Route mode. The orange line is the route, and the list in the sidebar names its turns: *A L* means "around cone A, turning left".
3. **Watch it.** Press <kbd>3</kbd> for Preview, then <kbd>Space</kbd> to play. The panel shows the time; the box at the top right shows speed and lean.
4. **Make your own.** Click **New**. In Layout mode (<kbd>1</kbd>), click on empty space to drop cones. In Route mode, click next to each cone on the side the bike should pass.
5. **Print it.** Press <kbd>4</kbd>, check the panels, and click **Print…**. Click **Save** to keep the track as a file.

## The screen

![The app in Layout mode, with the parts numbered](img/overview.png)

| | Part | What it does |
|---|---|---|
| 1 | **Mode tabs** | Switch between Layout, Route, Preview and Print (keys <kbd>1</kbd>–<kbd>4</kbd>). |
| 2 | **File** | Track name, **New**, **Open…**, **Save**, undo ↶ and redo ↷, and **Load example…**. |
| 3 | **Mode panel** | Changes with the mode: the selected cone or gate, the turn list, playback, or print settings. |
| 4 | **Riding** | Turn radius, cone clearance, turn centre, fluidity and the grid. Shared by every mode except Print. |
| 5 | **Issues** | Path length and anything wrong with the route. See [Issues and troubleshooting](#issues-and-troubleshooting). |
| 6 | **Canvas** | The course. Drag empty space to pan, use the wheel to zoom, and press <kbd>F</kbd> to fit the whole course. |
| 7 | **Status bar** | Cursor position in metres, zoom, snap state, and a hint for what a click will do right now. |
| 8 | **Help** | Opens this manual. |

### Moving around the canvas

- **Pan:** drag empty space, drag with the middle mouse button, or hold <kbd>Space</kbd> and drag.
- **Zoom:** use the mouse wheel; the point under the cursor stays put.
- **Fit:** press <kbd>F</kbd> to frame the whole course.

The grid has a line every metre and a darker line every 5 m. A scale bar sits in the corner.

### Canvas buttons and the panel

A row of buttons sits in the top-left corner of the canvas. Each one does the same as a keyboard shortcut, so the editor also works without a keyboard. Hover over a button to see its name and key.

| Button | Action |
|---|---|
| ↶ ↷ | Undo, redo |
| − + ⤢ | Zoom out, zoom in, fit the course (<kbd>F</kbd>) |
| # | Snap to grid on/off (<kbd>G</kbd>), in Layout and Route |
| ⚑ ✕ | Layout: place the finish gate; delete the selected cone or finish gate |
| ⇆ | Route: put the next turn on the other side (like <kbd>Tab</kbd>, until the turn is added) |
| ◆ | Route: the next turn goes round a free pivot (like <kbd>Alt</kbd>+click) |
| ⌖ | Route: the next click or tap on the route selects that turn (like <kbd>Ctrl</kbd>+click) |
| ◎ ⇄ | Route, one turn selected: graze / on the cone (<kbd>C</kbd>), flip the turn (<kbd>X</kbd>) |
| ⌫ ✕ | Route: remove the last turn, or the selected turns |
| ▶ | Preview: play / pause (<kbd>Space</kbd>) |

To give the canvas more room, hide the side panel with **«** next to the title. **»** brings it back. The app remembers your choice.

### Touch screens

On a phone, the canvas fills the screen and the panel becomes a sheet at the bottom. At first it shows only the title and the mode tabs. Tap the grey bar at its top to open it to half the screen, or tap it again to close it. Swipe the bar up or down to move between closed, half and full height.

- **Pan:** drag empty space with one finger (in Route mode, use two fingers).
- **Zoom:** pinch with two fingers. Putting a second finger down cancels whatever the first finger started.
- **Layout:** tap to add a cone, and drag a cone or gate to move it. Touch targets are larger than with a mouse.
- **Route:** touch near a cone and the turn appears, as it does under the mouse. Slide your finger to change the cone or the side, then lift to add the turn. To cancel, lift your finger over the buttons or off the canvas. Use ⇆, ◆ and ⌖ in place of <kbd>Tab</kbd>, <kbd>Alt</kbd> and <kbd>Ctrl</kbd>.
- **Preview:** use ▶ on the canvas. The speed, lean and turn readout moves to a strip at the bottom.

### Coordinates and units

All lengths are in metres. The origin (0, 0) is the middle of the start gate's front edge. **+y** runs down the course, away from the start, and is drawn upwards on screen. **+x** is to the right as you look down the course. The status bar, the cone fields and the printed setup sheet all use these coordinates.

![Course coordinates: the origin at the start gate, +y down the course](img/coords.svg)

## Layout mode

Layout mode is where you set out the course: gates and cones.

![Layout mode with the start gate selected](img/layout.png)

### Cones

- **Add:** click on empty space. New cones are labelled A, B, C… in order, and the new cone is selected.
- **Select:** click a cone. The **Selection** panel shows its label and its x and y position.
- **Move:** drag it. It snaps to the grid unless you hold <kbd>Alt</kbd>.
- **Type a position:** edit **x** and **y** in the panel and press <kbd>Enter</kbd>.
- **Place relative to another cone:** choose a cone under **Relative to**. Then edit **Δx** and **Δy**, the offsets from that cone. This is handy for measured layouts ("C is 4.5 m left of B and 7.8 m further down").
- **Rename:** edit **Label**. The label is what the route, the print and the setup sheet show.
- **Delete:** press <kbd>Delete</kbd> or <kbd>Backspace</kbd>, or click **Delete cone**. Turns around a deleted cone are removed too; the panel tells you how many turns use it.

### Gates

Every track has a **start gate**. The run starts standing inside it, and by default it finishes back in the same gate. Click the gate to edit it:

- **Type:** one of three gate types, shown below.
- **Width** and **Depth:** the box size in metres. A line gate has no depth.
- **x**, **y**, **Rotation:** position and heading. 0° points straight down the course. Drag the gate to move it. Drag the round handle in front of it to rotate it in 15° steps, or freely with <kbd>Alt</kbd>.
- **Start lane:** for the six-cone box, the lane you start in (S). The other lane is the goal lane (G), where the run finishes.

![The three gate types, with their start and finish points](img/gates.svg)

To finish somewhere else, deselect everything (click empty space or press <kbd>Esc</kbd>), click **Place finish gate**, then click where it goes. Select the finish gate to edit it or **Remove finish gate**. With a separate finish, the route ends there instead of returning to the start.

### Grid and snapping

New and dragged cones, gates and pivots snap to the grid. Change the step (0.1, 0.25, 0.5 or 1 m) or turn snapping off under **Grid** in the Riding panel. Press <kbd>G</kbd> to toggle it from the keyboard. Hold <kbd>Alt</kbd> to ignore the grid for a single drag or click. The status bar shows `snap 0.5 m` or `snap off`.

## Route mode

The route is a list of **turns**. Each turn goes round one cone (or a free pivot), either left or right. Between turns the line is straight, or as smooth as you ask with [fluidity](#fluidity). The app works out the rest of the geometry.

### How turns are named

A turn is written as the cone's label plus a direction:

- **L, a left turn:** the cone is on the rider's left and the bike circles it anticlockwise.
- **R, a right turn:** the cone is on the rider's right and the bike circles it clockwise.

![A L and A R: the same cone, ridden left and right](img/turn-dirs.svg)

So GP-8 reads *A L, B R, A L, B R, …*: a figure of eight, alternating left round A and right round B. A turn with more than one full circle shows *×2*, *×3* and so on.

### Adding turns

Hover near a cone, within about 3 m, and a **blue preview line** (the "ghost") shows what the route would look like with that turn. The status bar names it, for example `Click: A L`. Click to add it.

Which way round depends on **which side of the cone you click**. Picture the line from where the route is now (the start, or the previous cone) to the cone. Click to the **right** of that line and the bike passes the cone on its right, which is a **left** turn. Click to the **left** for a **right** turn. In practice: click where you want the bike to go.

![Click where the bike should go: right of the approach gives L, left gives R](img/side-click.svg)

- <kbd>Tab</kbd> flips the side of the turn under the cursor, if the rule picked the wrong one.
- If the turn would hit a cone or break the route, the ghost turns **red and dashed** and the status bar says why. You can still click; the problem then shows in the Issues list.
- New turns go at the end of the list, marked **▸ new turns go here**. To add turns in the middle, select a turn and click **Insert before**. **Back to the end** returns to appending.
- <kbd>Backspace</kbd> removes the last turn: the one just before the insertion point.
- Older turns fade as the route grows, so the last few you placed stand out.

![Route mode: hovering next to cone B shows the ghost of the next turn](img/route.png)

> **Route mode always shows the geometric line**, the one your clicks refer to. If fluidity is above 0, the smoother fluid line is drawn faintly underneath. Preview and Print use the fluid line.

### Extra laps

To circle the same cone more than once, click **right on** the cone you just turned round (within about 0.8 m). The status bar says `Click: extra lap (A L ×2)`. Clicks within half a second of the previous one never add a lap, so a quick double-click doesn't add one by accident. You can also set **Laps** in the turn editor.

### Free pivots

A **pivot** is a turn around an empty point instead of a cone. Use one for a U-turn in open space, or to shape the line where there is no cone. It is drawn as a small purple diamond.

![A route with a free pivot P1](img/pivot.svg)

- **Add:** hold <kbd>Alt</kbd> and click, or click the **◆ Pivot** button and then click. The ghost shows the pivot turn before you commit. It turns towards the side of the route you place it on; <kbd>Tab</kbd> flips it.
- **Reuse:** click an existing pivot to turn round it again.
- **Move:** drag it.
- A pivot disappears when no turn uses it any more.

### Editing turns

Select a turn by clicking it in the **Turns** list, or by holding <kbd>Ctrl</kbd> (<kbd>⌘</kbd> on a Mac) and clicking its arc on the canvas. The selected turn is highlighted on the canvas, and the editor below the list offers:

- **⇄ Flip** (<kbd>X</kbd>): change L to R or R to L.
- **Laps:** the number of full circles, 1 or more.
- **Turn centre** (<kbd>C</kbd>): *graze* or *on the cone* for this turn alone. See [Turn centre](#turn-centre-graze-or-on-the-cone).
- **Insert before:** new turns go in front of this one.
- **Delete turn** (<kbd>Delete</kbd>).

A coloured dot after a turn in the list marks its worst issue: red for errors, amber for warnings, blue for notes.

### Repeats

Many figures repeat a block of turns. Instead of clicking it out several times, select the first turn of the block, then <kbd>Shift</kbd>+click the last one in the list. Set **Repeat — Times** and click **Apply**. The block gets a purple bar in the list and a *×n* badge, and the route rides it n times. **Remove repeat** undoes it. **Delete turns** removes the whole selected range.

### Turn centre: graze or on the cone

Each cone turn has a centre, and the bike circles it at the turn radius R.

- **On the cone:** the centre is the cone itself, so the bike keeps R away from it. This is wide and simple.
- **Graze** (the default): the centre moves inward so the line passes the cone at just the clearance c. This is how gymkhana is really ridden: tight round the cone. It also makes slaloms possible that are far too tight to ride with the cone as the centre.

![The same left turn with the centre on the cone (wide) and grazing (tight)](img/centre-modes.svg)

The default for new turns is set by **Turn centre** in the Riding panel. Override it per turn in the turn editor, or with <kbd>C</kbd>.

The app finds the graze centre automatically. If you want the contact point elsewhere, select a single graze turn and drag its **centre handle**. That pins the centre; **Auto centre** releases it. Pinning the centre in line with the cones gives the shortest loop at the end of a row. If a pinned centre would break the line (its circle runs into the next turn's), the app moves it towards the cone along the direction you chose, just as far as needed: the turn then grazes wider than the cone clearance, a dot marks the actual centre, and the Issues list says by how much. If an automatic graze centre cannot be found, for example because the turns around it are too tight, the app first tries grazing wider, and only then falls back to the cone as centre.

## Riding settings

The **Riding** panel holds the settings that shape the line. They are saved with the track.

### Turn radius R

R is the radius of the bike's path in a turn: how tight the rider can turn. Smaller is tighter and faster, and harder. The presets are:

| Preset | R |
|---|---|
| Beginner | 3.5 m |
| Intermediate | 2.0 m |
| Advanced | 1.5 m |

The slider runs from 1 to 6 m. Below 1.4 m, a typical bike's lock limit, the Issues list adds a note.

On the geometric line every turn is an arc of a circle of radius R. Arcs are joined by straight lines that just touch both circles (tangents):

![The geometric line: turn circles of radius R joined by tangent straights](img/tangents.svg)

### Cone clearance c

c is how close the line passes a cone when grazing. It is also the distance at which the app reports a cone hit. The default is 0.6 m, roughly half a bike's width plus a margin. Range 0.3–1 m.

### Fluidity

Real riders don't ride arc–straight–arc. They blend turns together and stay leaned over through quick changes of direction. **Fluidity** sets how far the line goes that way:

- **0, geometric:** pure arcs and straights, the shortest line for the given R.
- **1, fluid:** curvature changes smoothly and the line flows from turn to turn, at the cost of a little extra distance.
- **In between:** a mix of the two.

![The same route at fluidity 0, 0.5 and 1](img/fluidity.svg)

The fluid line is computed in the background. While it works, the panel says *Solving the fluid line…* and the geometric line stands in. Results are cached, so returning to a value you've used is instant. If it cannot be solved, the geometric line is used and a note says so.

## Preview mode

Preview runs a rider model along the route and shows the result.

![Preview mode: the bike mid-run with speed colours and the readout](img/preview.png)

### Playback

- **▶ Play / ❚❚ Pause**, or <kbd>Space</kbd>.
- **Playback speed:** 0.25×, 0.5×, 1×, 2× or 4×.
- **Scrubber:** drag to any moment of the run. The total time is shown next to it.
- **Follow:** keep the bike centred on the canvas.
- **Trail:** draw the part of the route already ridden. Earlier turns fade.
- **Speed colours:** colour the whole route by speed, from blue (slow) through green and yellow to red (fastest).
- **Bike:** how the bike looks. *Classic* (rendered from a 3D model, front wheel and bars turning into the lean) is the default; any other bikes are sprite sheets added to the project (see `sprites/README.md`). The choice is remembered in this browser.

The readout over the canvas shows **Time**, **Speed** (km/h), **Lean** (degrees, L or R) and the current **Turn**. The bike sprite leans with the model.

![Speed colours on GP-8: green in the turns, orange to red on the crossing straights, blue only at the start and finish](img/speed-map.svg)

### Rider model

The time comes from a simple, honest model of what limits a bike in a gymkhana run:

- **Max lean:** the steepest lean the rider will use. It caps cornering speed: a tighter curve or a smaller lean means a slower corner.
- **Lean rate:** how fast the rider can flick the bike from one side to the other, in °/s. It slows quick direction changes.
- **Accel** and **Brake:** the strongest acceleration and braking, in m/s².
- **Top speed:** the speed the bike never exceeds, in m/s.
- **Transition:** the shortest distance over which the rider changes curvature, in metres. It smooths the instant arc-to-straight jumps of the geometric line.

The run starts and ends at a standstill. **Club rider** and **Elite rider** are ready-made sets of values. Change any value and the preset shows **Custom**. These settings are saved with the track, like the riding settings.

![Speed and lean along GP-8 for the club rider](img/speed-chart.svg)

The chart shows the pattern on GP-8. Speed builds on each crossing straight and drops into each turn, and lean flips from left to right between A and B, sitting at the 45° limit in the turns.

> **What the time means.** The model assumes perfect grip, perfect technique and no hesitation. It is best for comparing lines and layouts with each other, for example which of two routes is quicker, or how much a tighter R is worth. It is not a prediction of a real rider's time.

## Print mode

Print mode turns the route into course sheets. A long route drawn as one picture becomes a tangle, so the app splits it into **panels**. Each panel shows one stretch of the route, starts with a dot and ends with an arrow.

![Print mode: the pages as they will print, with break points on the route](img/print.png)

### Page settings

- **Paper size:** A4 or Letter.
- **Orientation:** landscape or portrait.
- **Panels per page:** 1, 2, 3, 4 or 6.
- **B&W friendly (line styles):** use dashes as well as colours, for black-and-white printers.
- **Earlier route in grey:** show the route already covered in faint grey behind each panel, for context.
- **Show pivots:** mark free pivots on the sheets and in the setup table.
- **Setup sheet first:** add a first page for whoever sets out the course: a plan with a 1 m grid and a table of every cone's x and y, plus its distance and bearing from the start gate (0° straight down the course, positive to the right).

These settings are saved with the track.

![A printed page: three panels of GP-8](img/print-page.svg)

Within a panel the route changes colour (orange, blue, red) at the middle of each straight. That makes it easy to follow the line through a crossing. Each page carries the track name, the date, R, the cone count, the length, the estimated time and a scale bar.

### Panels and breaks

The app picks the breaks itself. It keeps each panel readable, with few crossings and little doubling back over the same ground, and uses as few panels as it can. The **Panels** list shows every panel with its turn count, crossings and overlap.

To decide yourself, click the **dots on the route** in the page preview. Each dot is a possible break: click to add or remove one. Your breaks are saved with the track. **Back to automatic** discards them.

### Output

- **Print…** opens the browser's print dialog. To get a **PDF**, choose *Save as PDF* as the printer.
- **SVG** saves all pages in one vector file, for editing or sharp printing elsewhere.
- **PNG strip** saves all panels side by side in one image, handy for a phone or a chat.
- **PNG per panel** saves one image per panel.

## Files, saving and examples

- **Autosave:** the current track is kept in this browser and comes back when you reopen the app. It is not shared between browsers or devices.
- **Save** downloads the track as a `.track.json` file named after the track. **Open…** loads one. Files contain the layout, the route and all settings; every line and time is recomputed when you open the file.
- **New** starts an empty track and **Load example…** loads one of the standard figures. Both ask before replacing a track that has cones or turns.
- **Undo / redo:** <kbd>Ctrl</kbd>+<kbd>Z</kbd> and <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> (or <kbd>Ctrl</kbd>+<kbd>Y</kbd>); on a Mac use <kbd>⌘</kbd>. A whole drag is one step. History covers the last 200 steps and is cleared when you open, start or load a track.

The examples are the base figures of the international gymkhana catalogue: GP-8, Rotation GP, L GP, Umigame (and GP2/GP3), Shiso, Triangle, Satokana, Kota, Ikkyukana, High-Speed Switch & Link, Arrow, Double, TUNA and KAY. GP-8 and *Shiso GP (full route)* come with a route; Shiso's U-turn centres are pinned in line with the cones. For the others, the layout is given and building the route is up to you.

## Issues and troubleshooting

The **Issues** panel lists everything the app has found wrong with the current route. **Errors** (red) mean the line can't be ridden as drawn. **Warnings** (amber) mean it can, but something is off. **Notes** (blue) are for information. Issues tied to a place are also marked on the canvas, and issues tied to a turn put a dot next to it in the turn list.

| Message | What it means | What to do |
|---|---|---|
| **No line from turn n to turn m** | Two consecutive turns in opposite directions have centres closer than 2R. No straight line can leave one circle and join the other. | Flip one of the turns, use a smaller R, or graze instead of turning on the cone. |
| **The start point is inside the first turn circle** (or **finish … last**) | The first or last turn circle covers the gate. | Move the first or last cone further from the gate, reduce R, or flip the turn. |
| **Path passes … from cone X** | The line comes closer to a cone than the clearance c: a cone hit. | Flip the turn on the wrong side, add a turn, or move the cone. |
| **Graze line did not converge** / **using the cone as centre** | No graze centre could be found for that turn, so it turns on the cone instead. Usually the turns around it are too tight for R. | Reduce R, or set that turn to *on the cone* yourself. |
| **Turn n: grazing … m from the cone (not …)** | A note: the turn's graze was widened (its centre moved towards the cone) so the line connects. | Nothing, or move the pinned centre handle to another direction. |
| **R is below the cone clearance** | A graze centre needs R ≥ c. | Raise R or lower c. |
| **The pinned centre puts the cone contact outside the ridden arc** | A dragged centre handle no longer makes sense for the turn. | Click **Auto centre**. |
| **The start line leaves the gate … off its axis** / **does not leave the start gate through its front opening** | The first straight leaves the gate at a sharp angle or through its side. | Move the first cone more in front of the gate, or rotate the gate. |
| **Does not enter the finish gate through its front opening** | The same at the finish. | Move the last cone, or the finish gate. |
| **Course is … × … m** | The course is larger than the international GP limit of 20 × 40 m. | A note only. |
| **R … is below the bike's minimum radius** | R is under 1.4 m. | A note only. |
| **Turn n refers to a missing cone or pivot** | A turn's cone is gone, usually from an edited file. | Delete the turn. |
| **The fluid line did not fully converge** | The fluid solver stopped before it was fully happy. The line shown is close but may graze a cone slightly. | Nudge fluidity slightly, or accept it. |

![Why opposite turns need room: a left circle and a right circle closer than 2R have no common straight line](img/no-tangent.svg)

**Common questions**

- *My click added the turn on the wrong side.* Press <kbd>Backspace</kbd>, hover again and press <kbd>Tab</kbd> before clicking, or select the turn and press <kbd>X</kbd>.
- *A slalom refuses to alternate.* Check that the turns are set to *graze*. With the centre on the cone, cones closer than 2R apart cannot be slalomed.
- *The route looks different in Preview than in Route mode.* Route mode shows the geometric line and Preview the fluid one; set fluidity to 0 to make them the same.
- *I want the app in Ukrainian.* Pick **УКР** in the language box next to the app title. The app reloads in that language; your track stays.
- *Keys do nothing.* A text field or slider probably has the focus. Click on the canvas or press <kbd>Esc</kbd>.
- *I lost my track.* It is autosaved in the browser you used. A different browser, a private window or clearing site data starts empty, so use **Save** for anything you want to keep.

## Keyboard and mouse reference

**Everywhere**

| Input | Action |
|---|---|
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> | Layout, Route, Preview, Print |
| <kbd>?</kbd> or <kbd>F1</kbd> | Open or close this manual |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> | Undo |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>, <kbd>Ctrl</kbd>+<kbd>Y</kbd> | Redo |
| <kbd>F</kbd> | Fit the course in view |
| <kbd>G</kbd> | Snap to grid on/off |
| <kbd>Esc</kbd> | Close the manual; clear the selection, the tool and the insertion point |
| Wheel | Zoom at the cursor |
| Drag empty space, middle-drag, <kbd>Space</kbd>+drag | Pan |

**Layout mode**

| Input | Action |
|---|---|
| Click empty space | Add a cone |
| Click a cone or gate | Select it |
| Drag a cone or gate | Move it (snaps to the grid) |
| Drag the gate's round handle | Rotate the gate in 15° steps |
| <kbd>Alt</kbd> while dragging | No snapping |
| <kbd>Delete</kbd> / <kbd>Backspace</kbd> | Delete the selected cone or finish gate |

**Route mode**

| Input | Action |
|---|---|
| Click near a cone | Add a turn round it, on the side you clicked |
| Click right on the previous cone | Extra lap |
| <kbd>Tab</kbd> | Flip the side of the turn under the cursor |
| <kbd>Alt</kbd>+click | Add a free pivot (hold <kbd>Alt</kbd> to preview it) |
| Click / drag a pivot | Turn round it / move it |
| <kbd>Ctrl</kbd>+click the route | Select that turn |
| <kbd>Shift</kbd>+click in the turn list | Select a range of turns |
| <kbd>X</kbd> | Flip the selected turn |
| <kbd>C</kbd> | Toggle graze / on the cone for the selected turn |
| Drag the centre handle | Pin a graze turn's centre |
| <kbd>Delete</kbd> / <kbd>Backspace</kbd> | Delete the selected turns, or else the last turn |

**Preview mode**

| Input | Action |
|---|---|
| <kbd>Space</kbd> | Play / pause |

## Glossary

- **Anchor:** the cone or pivot a turn goes round.
- **Clearance (c):** how close the line passes a cone; closer than this is a cone hit.
- **Fluid line:** the smoothed line computed for fluidity above 0.
- **Geometric line:** arcs of radius R joined by straight tangents. It is the shortest line for a given R.
- **Graze:** a turn whose centre is shifted inward so the line just clears the cone.
- **Panel:** one printed stretch of the route.
- **Pivot:** a turn centre in open space, not at a cone.
- **Turn radius (R):** the radius of the bike's path in a turn.
