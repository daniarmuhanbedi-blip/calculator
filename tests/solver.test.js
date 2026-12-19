'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { solve, evaluate, gridCount } = require('../lab/solver.js');

const answers = p => solve(p).roots.map(({ value, multiplicity }) => [value, multiplicity]);

test('a strict sign change on a fixed grid misses three exact grid hits', () => {
  const p = [1, 0, -1, 0];
  assert.equal(gridCount(p), 0);
  assert.deepEqual(answers(p), [[-1, 1], [0, 1], [1, 1]]);
});

test('a touch counts once and has multiplicity two', () => {
  assert.deepEqual(answers([1, 0, -3, 2]), [[-2, 1], [1, 2]]);
  assert.deepEqual(answers([-1, 0, 3, -2]), [[-2, 1], [1, 2]]);
});

test('triple roots work away from the origin', () => {
  assert.deepEqual(answers([8, -12, 6, -1]), [[0.5, 3]]);
  assert.deepEqual(answers([1, 0, 0, 0]), [[0, 3]]);
});

test('each bisection bracket contains the answer and its width halves', () => {
  const p = [1, 0, 0, -2];
  const [root] = solve(p).roots;
  assert.ok(Math.abs(root.value - Math.cbrt(2)) < 1e-10);
  assert.ok(root.trace.length > 20);
  root.trace.forEach(({ left, right, mid, y }, i, trace) => {
    assert.ok(evaluate(p, left) * evaluate(p, right) <= 0);
    assert.equal(evaluate(p, mid), y);
    if (i) {
      const prior = trace[i-1];
      assert.ok(Math.abs((prior.right - prior.left) / 2 - (right - left)) < 1e-14);
    }
  });
});

test('three irrational roots are sorted and have small residuals', () => {
  const p = [-1, 0, 3, -1];
  const roots = solve(p).roots;
  assert.equal(roots.length, 3);
  roots.forEach(({ value }, i) => {
    assert.ok(!i || value > roots[i-1].value);
    assert.ok(Math.abs(evaluate(p, value)) < 1e-10);
  });
});

test('lower degrees distinguish no roots, a double root and all real numbers', () => {
  assert.equal(solve([0, 0, 0, 0]).kind, 'all');
  assert.equal(solve([0, 0, 0, 3]).kind, 'finite');
  assert.deepEqual(answers([0, 0, 0, 3]), []);
  assert.deepEqual(answers([0, 0, -2, 1]), [[0.5, 1]]);
  assert.deepEqual(answers([0, 1, 0, 1]), []);
  assert.deepEqual(answers([0, 1, -2, 1]), [[1, 2]]);
  assert.deepEqual(answers([0, -2, 0, 8]), [[-2, 1], [2, 1]]);
});

test('a distant third root is not clipped by a fixed viewing window', () => {
  const p = [1, -50, -1, 50];
  assert.deepEqual(answers(p), [[-1, 1], [1, 1], [50, 1]]);
});

test('limits are enforced at the solver boundary', () => {
  for (const p of [[1, 2], [0, 0, NaN, 1], [1, 0, 0.1, 0], [1, 100, 0, 1], null]) {
    assert.throws(() => solve(p), RangeError);
  }
});
