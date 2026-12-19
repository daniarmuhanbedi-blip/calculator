import unittest
from fractions import Fraction

import verify


class OracleTest(unittest.TestCase):
    def test_exact_factors(self):
        case = verify.from_roots(Fraction(2, 3), -1, Fraction(2, 3))
        self.assertEqual(case.coefficients, (9, -3, -8, 4))
        self.assertEqual(case.expected, ((-1, 1), (Fraction(2, 3), 2)))

    def test_strictly_positive_factor(self):
        case = verify.from_roots(2, positive_factor=(1, 2))
        self.assertEqual(case.coefficients, (1, -4, 7, -6))
        self.assertEqual(case.expected, ((2, 1),))
        with self.assertRaises(ValueError):
            verify.from_roots(2, positive_factor=(1, 0))

    def test_missing_root_is_a_failure(self):
        problem = verify.compare(verify.REGRESSIONS[0], {"kind": "finite", "roots": []})
        self.assertEqual(problem, "wrong number of distinct roots")

    def test_validator_rejects_bad_results(self):
        case = verify.from_roots(1, 1)
        for roots in ([[1, 1]], [[1.01, 2]], [[float("nan"), 2]], [[None, 2]]):
            self.assertIsNotNone(verify.compare(case, {"kind": "finite", "roots": roots}))
        self.assertIsNone(verify.compare(case, {"kind": "finite", "roots": [[1.000000001, 2]]}))
        self.assertIsNotNone(verify.compare(verify.REGRESSIONS[-1], {"kind": "finite", "roots": []}))

    def test_whole_corpus_includes_seeded_cases(self):
        full = verify.corpus(None, 42)
        self.assertEqual(len(full), len(set(case.coefficients for case in full)))
        self.assertTrue(set(verify.corpus(1000, 18)).issubset(set(full)))

    def test_seed_is_reproducible_and_cases_are_distinct(self):
        cases = verify.corpus(1000, 42)
        self.assertEqual(cases, verify.corpus(1000, 42))
        self.assertEqual(len({case.coefficients for case in cases}), 1000)
        for case in cases:
            self.assertLessEqual(max(map(abs, case.coefficients)), 50)
            for root, _ in case.expected:
                value = 0
                for coefficient in case.coefficients:
                    value = value * root + coefficient
                self.assertEqual(value, 0)


if __name__ == "__main__":
    unittest.main()
