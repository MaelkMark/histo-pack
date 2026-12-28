import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from make_atlas import build


class WorldAtlasTest(unittest.TestCase):
    def test_shared_detail_and_missing_translation(self):
        edge = [[1,0],[1.01,0.5],[1,1]]
        features = [dict(properties={'NAME':name}, geometry=dict(type='Polygon',coordinates=[ring]))
                    for name,ring in [('West',[[0,0],*edge,[0,1],[0,0]]),
                                      ('East',[[2,1],*edge[::-1],[2,0],[2,1]])]]
        with patch('make_atlas.snapshot_file'), patch('make_atlas.read',return_value={'features':features}):
            atlas = build(dict(first='1200-01-01',last='1201-01-01',bounds=[-180,-80,180,80],
                               countries={'West':{'name':'Nyugat','id':'west'}}))
        self.assertEqual(atlas['missingNames'],['East'])
        for ring in atlas['rings']:
            self.assertIn((1.01,0.5),ring)
