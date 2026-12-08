"""Exercise calendar, idempotency, and failure retention without market requests."""
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import exchange_calendars as xc
import pandas as pd

from refresh_qs_closes import SYMBOLS, eligible_session, refresh


class ClosingSnapshotTests(unittest.TestCase):
    def test_holiday_early_close_and_summer(self):
        cal = xc.get_calendar('XNYS')
        for now, expected in (
            ('2026-12-24T18:59:00Z', '2026-12-23'),
            ('2026-12-24T19:00:00Z', '2026-12-24'),
            ('2026-12-25T22:17:00Z', '2026-12-24'),
            ('2026-12-27T22:17:00Z', '2026-12-24'),
            ('2026-07-20T20:59:00Z', '2026-07-17'),
            ('2026-07-20T21:00:00Z', '2026-07-20'),
        ):
            self.assertEqual(eligible_session(pd.Timestamp(now), cal), date.fromisoformat(expected), now)

    def test_only_one_update_and_no_partial_publish(self):
        with TemporaryDirectory() as root:
            out = Path(root) / 'closes.json'
            calls = []
            def good(symbol, session):
                calls.append((symbol, session))
                return 12.34

            now = pd.Timestamp('2026-12-24T22:17:00Z')
            self.assertTrue(refresh(out, now, good))
            original = out.read_bytes()
            self.assertIn(b'2026-12-24', original)
            self.assertFalse(refresh(out, pd.Timestamp('2026-12-25T22:17:00Z'), good))
            self.assertEqual(len(calls), len(SYMBOLS))

            def bad(symbol, _):
                return float('nan') if symbol == SYMBOLS[-1] else 10.0

            with self.assertRaises(ValueError):
                refresh(out, pd.Timestamp('2026-12-28T22:17:00Z'), bad)
            self.assertEqual(out.read_bytes(), original)


if __name__ == '__main__':
    unittest.main()
