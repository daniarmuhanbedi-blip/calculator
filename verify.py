"""Build polynomials from known rational factors, then test the browser engine in Node."""
import argparse
from collections import Counter
from dataclasses import dataclass
from fractions import Fraction
from itertools import combinations_with_replacement
import json
import math
from pathlib import Path
import random
import subprocess
import sys


BASE = Path(__file__).resolve().parent
TOLERANCE = 1e-8


@dataclass(frozen=True)
class Case:
    coefficients: tuple[int, ...]
    expected: tuple[tuple[Fraction, int], ...]

    @property
    def kind(self):
        return "finite" if any(self.coefficients) else "all"


def multiply(left, right):
    """Convolution in descending powers of x."""
    product = [0] * (len(left) + len(right) - 1)
    for i, a in enumerate(left):
        for j, b in enumerate(right):
            product[i + j] += a * b
    return tuple(product)


def from_roots(*roots, scale=1, positive_factor=None):
    """A root p/q gives the integer factor qx - p. No numerical solving here."""
    factors = [Fraction(root) for root in roots]
    coefficients = (scale,)
    for root in factors:
        coefficients = multiply(coefficients, (root.denominator, -root.numerator))
    if positive_factor is not None:
        # (x - h)^2 + k never contributes a real root when k > 0.
        h, k = positive_factor
        if k <= 0:
            raise ValueError("k must be positive")
        coefficients = multiply(coefficients, (1, -2*h, h*h + k))
    if len(coefficients) > 4 or scale == 0:
        raise ValueError("Expected a nonzero polynomial of degree at most three")
    padded = (0,) * (4 - len(coefficients)) + coefficients
    return Case(padded, tuple(sorted(Counter(factors).items())))


REGRESSIONS = (
    from_roots(-1, 0, 1),
    from_roots(-2, 1, 1),
    from_roots(0, 0, 0),
    from_roots(Fraction(1, 2), Fraction(1, 2), Fraction(1, 2)),
    from_roots(-1, 1, 50),
    from_roots(2, 2),
    from_roots(positive_factor=(0, 1)),
    from_roots(Fraction(-1, 3)),
    from_roots(scale=3),
    Case((0, 0, 0, 0), ()),
)


def candidates():
    rationals = sorted({Fraction(p, q) for q in range(1, 5) for p in range(-8, 9)})
    for degree in range(1, 4):
        for roots in combinations_with_replacement(rationals, degree):
            yield from_roots(*roots)
    for h in range(-4, 5):
        for k in range(1, 6):
            yield from_roots(positive_factor=(h, k))
            for root in rationals:
                yield from_roots(root, positive_factor=(h, k))


def corpus(count, seed):
    """Distinct coefficients, a fixed regression set and a repeatable sample."""
    rng = random.Random(seed)
    fixed = {case.coefficients for case in REGRESSIONS}
    pool = {}
    for case in candidates():
        if max(map(abs, case.coefficients)) > 50:
            continue
        for sign in (1, -1):
            key = tuple(sign * x for x in case.coefficients)
            if key not in fixed:
                pool[key] = Case(key, case.expected)
    if count is None:
        return [*REGRESSIONS, *pool.values()]
    if not len(fixed) <= count <= len(fixed) + len(pool):
        raise ValueError(f"Choose a count from {len(fixed)} to {len(fixed) + len(pool)}")
    return [*REGRESSIONS, *rng.sample(list(pool.values()), count - len(fixed))]


def compare(case, result):
    if result["kind"] != case.kind:
        return "solution set mismatch"
    roots = result["roots"]
    if len(roots) != len(case.expected):
        return "wrong number of distinct roots"
    for (target, multiplicity), (value, found) in zip(case.expected, roots):
        if not isinstance(value, (int, float)) or not math.isfinite(value):
            return "nonfinite root"
        if abs(value - float(target)) > TOLERANCE:
            return "root outside tolerance or incorrect order"
        if found != multiplicity:
            return "wrong multiplicity"
    return None


def run(cases):
    process = subprocess.run(
        ["node", str(BASE / "lab" / "batch.js")], text=True, encoding="utf-8",
        input=json.dumps([case.coefficients for case in cases]),
        capture_output=True, check=True, timeout=30,
    )
    results = json.loads(process.stdout)
    if len(results) != len(cases):
        raise ValueError("Batch response length mismatch")
    failures = []
    for case, result in zip(cases, results):
        reason = compare(case, result)
        if reason:
            failures.append({
                "coefficients": case.coefficients, "reason": reason,
                "expected": [[str(x), m] for x, m in case.expected],
                "kind": case.kind, "actual": result,
            })
    return failures


def show_java_baseline():
    """Optional reproduction of three original CLI results, independent of the test verdict."""
    examples = ("x^3-x=0", "(x-1)^2*(x+2)=0", "x^3=0")
    for case, equation in zip(REGRESSIONS, examples):
        result = subprocess.run(
            ["java", "-Dfile.encoding=UTF-8", str(BASE / "EquationSolver.java"), equation],
            text=True, encoding="utf-8", capture_output=True, check=True, timeout=30,
        )
        expected = ", ".join(str(x) for x, _ in case.expected)
        print(f"{equation}  |  expected: {expected}  |  Java: {result.stdout.strip().splitlines()[-1]}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--count", type=int, default=1000, help="Total number of distinct cases")
    selection.add_argument("--all", action="store_true", help="Use the full generated corpus")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--report", type=Path, help="Write a JSON summary and any counterexamples")
    parser.add_argument("--java", action="store_true", help="Also print the original Java baseline")
    args = parser.parse_args()
    try:
        cases = corpus(None if args.all else args.count, args.seed)
        failures = run(cases)
        report = {
            "seed": None if args.all else args.seed, "cases": len(cases), "passed": len(cases) - len(failures),
            "absolute_tolerance": TOLERANCE, "failures": failures,
        }
        source = "full corpus" if args.all else f"seed={args.seed}"
        print(f"{report['passed']}/{len(cases)} passed ({source}, tolerance={TOLERANCE})")
        if failures:
            print(json.dumps(failures[0]), file=sys.stderr)
        if args.report:
            args.report.parent.mkdir(exist_ok=True, parents=True)
            args.report.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        if args.java:
            show_java_baseline()
        return int(bool(failures))
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    sys.exit(main())
