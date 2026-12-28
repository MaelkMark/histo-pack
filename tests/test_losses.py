"""Scene losses name a country and an earlier date."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from scenes import validate_scenes

ATLAS = {'first': '1914-01-01', 'last': '1921-12-31', 'places': {}, 'regionPaths': {},
         'records': [{'id': 'germany', 'first': '1914-01-01', 'last': '1921-12-31'}]}


def messages(losses):
    found = []
    validate_scenes({'a': {'losses': losses}}, {'event:a': {'date': '1920-01-10'}},
                    lambda *args: found.append(args[3]), lambda *args: 1, ATLAS)
    return found


class LossesTest(unittest.TestCase):
    def test_country_and_date(self):
        self.assertEqual(messages({'country': 'germany', 'since': '1914-01-01'}), [])

    def test_rejected(self):
        for losses in [True, 'germany', {'country': 'germany'},
                       {'country': 'france', 'since': '1914-01-01'},
                       {'country': 'germany', 'since': '1900-01-01'},
                       {'country': 'germany', 'since': '1920-01-10'}]:
            self.assertEqual(len(messages(losses)), 1, losses)


if __name__ == '__main__':
    unittest.main()
