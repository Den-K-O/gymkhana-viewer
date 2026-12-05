/**
 * Limited-memory BFGS for smooth unconstrained minimisation, with a backtracking Armijo
 * line search. Small and dependency-free; the fluid-line solver wraps it in an
 * augmented Lagrangian (constraints become smooth penalties).
 */

export type ObjGrad = (x: Float64Array, g: Float64Array) => number;

export interface LbfgsOptions {
  maxIter?: number;
  memory?: number;
  /** Stop when ‖g‖∞ falls below this. */
  gtol?: number;
  /** Stop when the relative decrease of f over an iteration falls below this. */
  ftol?: number;
  /**
   * Preconditioner: replace v by M⁻¹·v in place, for a symmetric positive definite M that
   * approximates the Hessian's structure. Used as the initial inverse Hessian H₀ = γ·M⁻¹.
   */
  precond?: (v: Float64Array) => void;
}

export interface LbfgsResult {
  f: number;
  iterations: number;
  evaluations: number;
  converged: boolean;
}

const dot = (a: Float64Array, b: Float64Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
};

/** Minimise fg starting from x (updated in place). */
export function lbfgs(fg: ObjGrad, x: Float64Array, o: LbfgsOptions = {}): LbfgsResult {
  const n = x.length;
  const m = o.memory ?? 8;
  const maxIter = o.maxIter ?? 200;
  const gtol = o.gtol ?? 1e-7;
  const ftol = o.ftol ?? 1e-11;
  const S: Float64Array[] = [];
  const Y: Float64Array[] = [];
  const rho: number[] = [];
  const g = new Float64Array(n);
  const gNew = new Float64Array(n);
  const xNew = new Float64Array(n);
  const d = new Float64Array(n);
  const alpha = new Float64Array(m);
  const tmp = new Float64Array(n);
  let f = fg(x, g);
  let evals = 1;
  let iter = 0;
  let converged = false;

  const gnorm = (v: Float64Array) => {
    let mx = 0;
    for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(v[i]!));
    return mx;
  };
  if (gnorm(g) < gtol) return { f, iterations: 0, evaluations: 1, converged: true };

  for (iter = 0; iter < maxIter; iter++) {
    // Two-loop recursion: d = −H·g.
    for (let i = 0; i < n; i++) d[i] = -g[i]!;
    const k = S.length;
    for (let j = k - 1; j >= 0; j--) {
      alpha[j] = rho[j]! * dot(S[j]!, d);
      const y = Y[j]!;
      const a = alpha[j]!;
      for (let i = 0; i < n; i++) d[i] = d[i]! - a * y[i]!;
    }
    if (o.precond) o.precond(d);
    if (k > 0) {
      let yHy: number;
      if (o.precond) {
        tmp.set(Y[k - 1]!);
        o.precond(tmp);
        yHy = dot(Y[k - 1]!, tmp);
      } else yHy = dot(Y[k - 1]!, Y[k - 1]!);
      const gamma = dot(S[k - 1]!, Y[k - 1]!) / yHy;
      for (let i = 0; i < n; i++) d[i] = d[i]! * gamma;
    } else {
      // First step: scale so the step is modest.
      const s = 1 / Math.max(1, gnorm(d));
      for (let i = 0; i < n; i++) d[i] = d[i]! * s;
    }
    for (let j = 0; j < k; j++) {
      const b = rho[j]! * dot(Y[j]!, d);
      const s = S[j]!;
      const c = alpha[j]! - b;
      for (let i = 0; i < n; i++) d[i] = d[i]! + c * s[i]!;
    }
    let slope = dot(g, d);
    if (!(slope < 0)) {
      // Not a descent direction (numerical trouble): reset to steepest descent.
      S.length = Y.length = rho.length = 0;
      for (let i = 0; i < n; i++) d[i] = -g[i]!;
      if (o.precond) o.precond(d);
      const s = 1 / Math.max(1, gnorm(d));
      for (let i = 0; i < n; i++) d[i] = d[i]! * s;
      slope = dot(g, d);
    }

    // Backtracking Armijo line search.
    let step = 1;
    let fNew = Infinity;
    let ok = false;
    for (let ls = 0; ls < 40; ls++) {
      for (let i = 0; i < n; i++) xNew[i] = x[i]! + step * d[i]!;
      fNew = fg(xNew, gNew);
      evals++;
      if (Number.isFinite(fNew) && fNew <= f + 1e-4 * step * slope) {
        ok = true;
        break;
      }
      step *= 0.5;
    }
    if (!ok) break;

    const sv = new Float64Array(n);
    const yv = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      sv[i] = xNew[i]! - x[i]!;
      yv[i] = gNew[i]! - g[i]!;
    }
    const sy = dot(sv, yv);
    if (sy > 1e-12 * Math.sqrt(dot(sv, sv) * dot(yv, yv))) {
      S.push(sv);
      Y.push(yv);
      rho.push(1 / sy);
      if (S.length > m) {
        S.shift();
        Y.shift();
        rho.shift();
      }
    }
    const fOld = f;
    x.set(xNew);
    g.set(gNew);
    f = fNew;
    if (gnorm(g) < gtol || Math.abs(fOld - f) <= ftol * Math.max(1, Math.abs(f))) {
      converged = true;
      iter++;
      break;
    }
  }
  return { f, iterations: iter, evaluations: evals, converged };
}
