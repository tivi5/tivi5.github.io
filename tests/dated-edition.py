"""Offline publication rehearsal. No remote writes or notification calls."""
import json
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from add_edition import CAT, build, decode


class Publication(unittest.TestCase):
    def setUp(self):
        self.raw = CAT.read_bytes().decode()
        self.old = decode(self.raw)['editions']
        self.today = self.old[0]
        self.day = (date.fromisoformat(self.today['date']) + timedelta(days=1)).isoformat()

    def test_roundtrip(self):
        for special in (True, False):
            label = 'édition spéciale test' if special else 'édition test'
            item = dict(self.today, date=self.day, special=special, label=label)
            result = build(self.raw, item, self.day)
            self.assertTrue(result.endswith(self.raw.split('"editions": [\n')[1]))
            self.assertEqual(decode(result)['editions'], [item, *self.old])
            with self.assertRaises(ValueError):
                build(result, item, self.day)

    def test_invalid(self):
        for item in (self.today, dict(self.today, date=self.day, stories=[])):
            with self.assertRaises(ValueError):
                build(self.raw, item, self.day)

    def test_large_catalogue(self):
        day = date.fromisoformat(self.today['date'])
        history = [dict(self.today, date=(day-timedelta(days=i)).isoformat()) for i in range(200)]
        raw = 'window.TIVI5_EDITIONS = ' + json.dumps(dict(schema=1, editions=history), indent=2) + ';'
        result = build(raw, dict(self.today, date=self.day), self.day)
        self.assertEqual(decode(result)['editions'][1:], history)


if __name__ == '__main__':
    unittest.main()
