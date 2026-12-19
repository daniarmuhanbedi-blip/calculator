'use strict';

// One process for a whole test corpus. Only numerical inputs and results cross the boundary.
const { readFileSync } = require('node:fs');
const { solve } = require('./solver.js');

const input = JSON.parse(readFileSync(0, 'utf8'));
const results = input.map(coefficients => {
  const { kind, roots } = solve(coefficients);
  return { kind, roots: roots.map(({ value, multiplicity }) => [value, multiplicity]) };
});
process.stdout.write(JSON.stringify(results));
