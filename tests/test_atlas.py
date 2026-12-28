"""Regression checks for source fidelity, NOT evidence of sovereignty."""
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from atlas_ids import identify
from prepare_atlas import ATLAS, CACHE, clip, prepare, read, rings, source_file


def contains(path,x,y):
    inside = False
    for (a,b),(c,d) in zip(path,path[1:]):
        if (b>y)!=(d>y) and x<a+(y-b)*(c-a)/(d-b):
            inside = not inside
    return inside


class AtlasTests(unittest.TestCase):
    def test_dissolve(self):
        from atlas_corrections import dissolve
        a=[(0,0),(1,0),(1,1),(0,1),(0,0)]
        b=[(1,0),(2,0),(2,1),(1,1),(1,0)]
        merged,=dissolve([a,b])
        self.assertTrue(contains(merged,1.5,.5))
        self.assertNotIn(((1,0),(1,1)),[(min(p,q),max(p,q)) for p,q in zip(merged,merged[1:])])
        with self.assertRaises(ValueError):
            dissolve([a[:-1]])

    def test_explanations(self):
        from datetime import date,timedelta
        config=read(ATLAS/'central.json')
        info=read(ATLAS/'central-notes.json')
        for start,end,hu,en in info['notes']+info['adjustedNotes']:
            self.assertLessEqual(start,end)
            for explanation in [hu,en]:
                self.assertGreater(len(explanation),20)
        day=date.fromisoformat(config['first'])
        while day.isoformat()<=config['last']:
            for key in ['notes','adjustedNotes']:
                hits=sum(start<=day.isoformat()<=end for start,end,*_ in info[key])
                self.assertIn(hits,[1] if key=='notes' else [0,1])
            day+=timedelta(days=1)

    def test_date_titles_and_border_warnings(self):
        from datetime import date
        notes=read(ATLAS/'central-notes.json')
        self.assertEqual(notes['dates'],sorted(notes['dateTitles']))
        for day,labels in notes['dateTitles'].items():
            date.fromisoformat(day)
            self.assertEqual(len(labels),2)
            for label in labels:
                self.assertIn(len(label.split()),(2,3))
        countries={row['id'] for row in read(ATLAS/'crosswalk.json')}
        for warning in notes['borderIssues']:
            self.assertTrue(warning['ids'] and set(warning['ids'])<=countries)
            self.assertLessEqual(date.fromisoformat(warning['from']),date.fromisoformat(warning.get('to','1941-12-31')))
            self.assertTrue(warning['hu'] and warning['en'])

    def test_digest(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/'wrong.csv'
            path.write_bytes(b'wrong version')
            with self.assertRaisesRegex(ValueError,'digest'):
                source_file(read(ATLAS/'source.json'),path,False)

    def test_holes_and_clip(self):
        data='SRID=4326;POLYGON ((0 0,0 5,5 5,5 0,0 0),(2 2,2 3,3 3,3 2,2 2))'
        outer,hole=rings(data,[1,1,4,4])
        self.assertEqual(set(outer),{(1,1),(4,1),(4,4),(1,4)})
        self.assertTrue(contains(hole,2.5,2.5))
        self.assertFalse(clip(outer,[6,6,9,9]))

    def test_ambiguous_or_missing(self):
        rule=read(ATLAS/'crosswalk.json')[0]
        layer=dict(first=rule['start'],last=rule['end'],records=[rule])
        for bad in ([],[rule,rule],[dict(rule,name='changed')],[dict(rule,end='1916-01-01')]):
            with self.assertRaises(ValueError):
                identify(layer,bad)

    @unittest.skipUnless(CACHE.exists(),'Run python tools/prepare_atlas.py --download first')
    def test_pinned_release(self):
        data=prepare(ATLAS/'central.json')
        self.assertEqual(len(data['records']),59)
        from datetime import date,timedelta
        day=date.fromisoformat(data['first'])
        while day.isoformat()<=data['last']:
            stamp=day.isoformat()
            for key in ['records','adjusted']:
                ids=[r['id'] for r in data[key] if r['first']<=stamp<=r['last']]
                self.assertGreaterEqual(len(ids),8)
                self.assertEqual(len(ids),len(set(ids)))
            day+=timedelta(days=1)
        self.assertEqual(len(set(r['code'] for r in data['records'])),13)
        for day in {r[k] for r in data['records'] for k in ('first','last')}:
            ids=[r['id'] for r in data['records'] if r['first']<=day<=r['last']]
            self.assertTrue(ids)
            self.assertEqual(len(ids),len(set(ids)))
        def check(day,x,y,*expected):
            self.assertEqual([r['id'] for r in data['records'] if r['first']<=day<=r['last']
                              and sum(contains(data['rings'][i],x,y) for i in r['rings'])%2],
                             list(expected),day)
        check('1914-01-01',19.04,47.50,'monarchia')
        check('1918-11-05',14.42,50.08)
        check('1918-11-11',14.42,50.08,'csehszlovakia')
        check('1920-06-03',23.59,46.77,'magyarorszag')
        for day in ['1920-06-04','1921-07-25','1921-07-26','1940-09-30']:
            check(day,23.59,46.77,'romania')
        check('1929-10-02',19.84,45.26,'shs')
        check('1929-10-03',19.84,45.26,'jugoszlavia')
        check('1938-11-01',21.26,48.72,'csehszlovakia')
        check('1938-11-02',21.26,48.72,'magyarorszag')
        check('1939-04-01',22.30,48.62,'csehszlovakia')
        check('1941-12-31',19.84,45.26,'jugoszlavia')
        check('1941-12-31',16.37,48.21,'ausztria')

        # Retain all original source probes above. Test the editorial layer separately.
        data['records']=data['adjusted']
        check('1918-10-27',14.42,50.08,'monarchia')
        for day in ['1918-10-28','1918-11-02','1918-11-03','1918-11-05','1918-11-10','1918-11-11']:
            check(day,14.42,50.08,'csehszlovakia')
        check('1918-11-05',21.0,51.5,'oroszorszag')
        check('1918-11-11',21.0,51.5,'lengyelorszag')
        for day in ['1920-06-03','1920-06-04','1920-10-28','1921-07-25']:
            check(day,23.59,46.77,'magyarorszag')
            check(day,19.84,45.26,'magyarorszag')
        check('1920-10-27',28.2966,46.9504,'oroszorszag')
        check('1920-10-28',28.2966,46.9504,'romania')
        check('1921-07-26',23.59,46.77,'romania')
        check('1921-07-26',19.84,45.26,'shs')
        check('1938-03-12',16.37,48.21,'ausztria')
        for day in ['1938-03-13','1938-09-29','1938-09-30','1941-12-31']:
            check(day,16.37,48.21,'nemetorszag')
            self.assertFalse(any(r['id']=='ausztria' and r['first']<=day<=r['last'] for r in data['records']))
