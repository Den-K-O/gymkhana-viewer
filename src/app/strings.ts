/** All UI text in one place (English for v1; localisation later). */
export const S = {
  appTitle: 'Gymkhana Track Builder',

  // File
  trackName: 'Track name',
  newTrack: 'New',
  open: 'Open…',
  save: 'Save',
  examples: 'Load example…',
  confirmNew: 'Start a new empty track? (The current one stays in undo until you reload.)',
  confirmReplace: 'Replace the current track?',
  openFailed: (msg: string) => `Could not open this file: ${msg}`,

  // Modes
  modes: { layout: 'Layout', route: 'Route', preview: 'Preview' },
  modeSoon: { route: 'Route editing arrives in M3', preview: 'Animation arrives in M4' },

  // Params
  params: 'Riding',
  radius: 'Turn radius R',
  clearance: 'Cone clearance c',
  centreMode: 'Turn centre',
  centreGraze: 'Graze (centre inward)',
  centreCone: 'On the cone',
  fluidity: 'Fluidity',
  fluidityEnds: ['Geometric', 'Fluid'] as const,
  fluidityPending: 'The fluid line solver is not built yet (M4b), so the geometric line is shown.',
  preset: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' },
  grid: 'Grid',
  gridStep: 'Snap step',
  snapToGrid: 'Snap to grid',

  // Selection
  selection: 'Selection',
  nothingSelected: 'Click empty space to add a cone. Click a cone or gate to select it.',
  cone: 'Cone',
  label: 'Label',
  relativeTo: 'Relative to',
  relativeNone: '— absolute —',
  deleteCone: 'Delete cone',
  turnsUsing: (n: number) => `Used by ${n} turn${n === 1 ? '' : 's'} (deleting removes them).`,
  startGate: 'Start gate',
  finishGate: 'Finish gate',
  startFinishGate: 'Start / finish gate',
  gateType: 'Type',
  gateTypes: { box4: 'Box (4 cones)', 'box6-lanes': 'Box with S/G lanes (6 cones)', line2: 'Line (2 cones)' },
  width: 'Width',
  depth: 'Depth',
  rotation: 'Rotation',
  startLane: 'Start lane',
  lanes: { left: 'Left', right: 'Right' },
  placeFinish: 'Place finish gate',
  removeFinish: 'Remove finish gate',
  finishDefault: 'No finish gate placed: the route finishes in the start gate.',

  // Issues
  length: 'Path length',
  issues: 'Issues',
  noIssues: 'No issues',
  noRoute: 'No route yet. Route mode (M3) will let you build it by clicking cones.',

  // Canvas
  snap: 'snap',
  snapOff: 'snap off',
  hintLayout: 'Click: add cone · Drag: move · Alt: no snap · Del: delete · Space/drag empty: pan · F: fit',
  hintPlaceFinish: 'Click where the finish gate goes · Esc: cancel',
  hintView: 'Drag: pan · Wheel: zoom · F: fit',

  undo: 'Undo',
  redo: 'Redo',
  metres: (v: number) => `${v.toFixed(2)} m`,
} as const;
