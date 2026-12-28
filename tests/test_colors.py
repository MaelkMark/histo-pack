"""Gray means unclassified or unnamed land, so no country may get it automatically."""
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from make_atlas import PALETTE


def saturation(color):
    channels = [int(color[i:i + 2], 16) for i in (1, 3, 5)]
    return max(channels) - min(channels)


class ColorTest(unittest.TestCase):
    def test_country_colors_are_not_gray(self):
        style = json.loads((ROOT / 'atlas/central-style.json').read_text('utf-8-sig'))
        for color in PALETTE + list(style['countries'].values()):
            self.assertGreaterEqual(saturation(color), 20, color)


if __name__ == '__main__':
    unittest.main()
