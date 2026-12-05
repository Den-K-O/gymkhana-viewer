/** All UI text in one place (English for v1; localisation later). */
export const S = {
  appTitle: 'Gymkhana Track Builder',
  figure: 'Figure',
  radius: 'Turn radius R',
  clearance: 'Cone clearance c',
  centreMode: 'Turn centre',
  centreGraze: 'Graze (centre inward)',
  centreCone: 'On the cone',
  fluidity: 'Fluidity',
  fluidityPending: 'Fluid line solver not built yet (M4b): showing the geometric line.',
  preset: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' },
  length: 'Path length',
  issues: 'Issues',
  noIssues: 'No issues',
  noRoute: 'No route yet for this figure: it will be drawn in Route mode (M3).',
  fit: 'Fit',
  metres: (v: number) => `${v.toFixed(2)} m`,
} as const;
