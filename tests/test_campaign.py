import unittest
from pathlib import Path
import json
import sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from campaign import validate
from prepare_atlas import ATLAS, CACHE, prepare


class CampaignTest(unittest.TestCase):
    def setUp(self):
        self.data=json.loads((ROOT/'tests/fixtures/campaign.json').read_text('utf8'))
        self.event={'date':'1939-09-01','end':'1939-10-06'}

    def test_stage_dates_and_sides(self):
        c=validate(self.data,self.event)
        self.assertEqual(len(c['stages']),10)
        self.assertEqual(set(c['forces']),{'pl','de','su','sk'})
        self.assertEqual(min(c['stages'][m['start']][0] for m in c['moves'] if m['force']=='su'),'1939-09-17')
        self.assertEqual(len(c['sites']),10)

    def test_bad_content(self):
        for array,key,value in [('sites','sources',['unknown']),('sites','x',360),
                                ('moves','overview','false'),('moves','force','missing'),('moves','end',99),
                                ('pockets','rx',-1),('moves','start',1.5)]:
            row=self.data[array][0]
            prev=row.copy();row[key]=value
            with self.assertRaises(ValueError):
                validate(self.data,self.event)
            row.clear();row.update(prev)

    @unittest.skipUnless(CACHE.exists(),'Download source atlas first')
    def test_coverage(self):
        d=prepare(ATLAS/'central.json',edition=ATLAS/'trianon.json',north=56)
        for day,*_ in self.data['stages']:
            rows=[r for r in d['adjusted'] if r['first']<=day<=r['last']]
            self.assertEqual(len(rows),len({r['id'] for r in rows}))
            pl=next(r for r in rows if r['id']=='lengyelorszag')
            points=[p for i in pl['rings'] for p in d['rings'][i]]
            self.assertTrue(all(11.5<x<28.5 and 43<y<56 for x,y in points))
        for site in self.data['sites']:
            self.assertTrue(11.5<site['x']<28.5 and 43<site['y']<56)
