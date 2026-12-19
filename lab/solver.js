/* A classic script works from file://. The same functions run under Node in CI. */
'use strict';

const RootLab = (() => {
  const LIMIT = 50;
  const evaluate = ([a, b, c, d], x) => ((a * x + b) * x + c) * x + d;

  function validate(coefficients) {
    if (!Array.isArray(coefficients) || coefficients.length !== 4 ||
        !coefficients.every(v => Number.isInteger(v) && Math.abs(v) <= LIMIT)) {
      throw new RangeError('Expected four integer coefficients between -50 and 50');
    }
  }

  // Integer inputs keep the signs of both discriminants exact at this scale.
  function quadratic(a, b, c) {
    if (a === 0) return b === 0 ? [] : [[-c / b, 1]];
    const disc = b * b - 4 * a * c;
    if (disc < 0) return [];
    if (disc === 0) return [[-b / (2 * a), 2]];
    // Recover the other root from the product to avoid subtracting close numbers.
    const q = -(b + Math.sign(b || 1) * Math.sqrt(disc)) / 2;
    return [[q / a, 1], [c / q, 1]].sort((u, v) => u[0] - v[0]);
  }

  function bisect(p, left, right) {
    const trace = [];
    const leftSign = Math.sign(evaluate(p, left));
    for (let step = 0; step < 64; step++) {
      const mid = (left + right) / 2;
      const y = evaluate(p, mid);
      trace.push({ left, right, mid, y });
      if (y === 0 || right - left < 1e-12) break;
      if (Math.sign(y) === leftSign) left = mid;
      else right = mid;
    }
    const x = trace.at(-1).mid;
    const integer = Math.round(x);
    return {
      value: Math.abs(x - integer) < 1e-10 && evaluate(p, integer) === 0 ? integer || 0 : x,
      multiplicity: 1, trace,
    };
  }

  function solve(p) {
    validate(p);
    const [a, b, c, d] = p;
    const stationary = quadratic(3 * a, 2 * b, c).map(([x]) => x);
    const result = { kind: 'finite', stationary, roots: [] };
    const add = (value, multiplicity) => result.roots.push({ value: value || 0, multiplicity, trace: [] });
    if (!a) {
      if (!b && !c && !d) result.kind = 'all';
      for (const [x, m] of quadratic(b, c, d)) add(x, m);
      return result;
    }
    const discriminant = 18*a*b*c*d - 4*b**3*d + b*b*c*c - 4*a*c**3 - 27*a*a*d*d;
    if (discriminant === 0) {
      const delta = b*b - 3*a*c;
      if (delta === 0) add(-b / (3*a), 3);
      else {
        const repeated = (9*a*d - b*c) / (2*delta);
        add(repeated, 2);
        add(-b / a - 2 * repeated, 1);
        result.roots.sort((r, s) => r.value - s.value);
      }
      return result;
    }
    // Every real root is inside the Cauchy bound. Each interval is monotone.
    const bound = 1 + Math.max(Math.abs(b), Math.abs(c), Math.abs(d)) / Math.abs(a);
    const points = [-bound, ...stationary, bound];
    for (let i = 1; i < points.length; i++) {
      const lo = points[i - 1], hi = points[i];
      if (evaluate(p, lo) * evaluate(p, hi) < 0) result.roots.push(bisect(p, lo, hi));
    }
    return result;
  }

  // Reproduce only the sign-change step of EquationSolver.roots for comparison.
  // The original desktop application uses direct formulas below degree three.
  function gridCount(p) {
    validate(p);
    const step = 2000 / 40000;
    let previous = evaluate(p, -1000);
    let count = 0;
    for (let i = 1; i <= 40000; i++) {
      const y = evaluate(p, -1000 + i * step);
      if (previous * y < 0) count++;
      previous = y;
    }
    return count;
  }

  return { solve, evaluate, gridCount, LIMIT };
})();

if (typeof module !== 'undefined') module.exports = RootLab;
