"""Check source assignments, not international recognition or survey precision."""
import unittest
from datetime import date,timedelta
from test_atlas import ATLAS, CACHE, contains, prepare, read
from scenes import validate_scenes


class SceneInputs(unittest.TestCase):
    def test_bad_overrides(self):
        for bad in [{'focus':[19,48,0]}, {'arrows':[['Paris']]}, {'places':['missing']},
                    {'date':'1921-02-29'}, {'layers':{'cities':1}}, {'unknown':True}]:
            errors=[]
            validate_scenes({'a':bad},{'event:a':{}},lambda *args:errors.append(args),
                            lambda *args:3,{'places':{},'first':'1914-01-01','last':'1941-12-31'})
            self.assertEqual(errors[0][:3],('scenes.json',3,'SCENE'))

    def test_text_and_presets(self):
        places=read(ATLAS/'trianon-cities.json')
        self.assertTrue(all('?' not in p['hu'] for p in places.values()))
        self.assertEqual(places['Cluj-Napoca']['hu'],'Kolozsvár')
        self.assertEqual(places['Paris']['hu'],'Párizs')
        self.assertIn(('1921-07-25','1921-07-26'),[(p['a'],p['b']) for p in read(ATLAS/'trianon.json')['presets']])


@unittest.skipUnless(CACHE.exists(),'Download pinned ETH data first')
class TrianonEdition(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.layer=prepare(ATLAS/'central.json',edition=ATLAS/'trianon.json')

    def test_all_dates(self):
        d=self.layer
        day=date.fromisoformat(d['first'])
        while day.isoformat()<=d['last']:
            stamp=day.isoformat()
            active=[r['id'] for r in d['adjusted'] if r['first']<=stamp<=r['last']]
            self.assertGreaterEqual(len(active),8)
            self.assertEqual(len(active),len(set(active)),stamp)
            day+=timedelta(days=1)

    def test_assignments(self):
        def probe(day,place,expected,raw=False):
            d=self.layer
            pt=d['places'][place] if isinstance(place,str) else dict(zip(('x','y'),place))
            owners=[r['id'] for r in d['records' if raw else 'adjusted']
                    if r['first']<=day<=r['last'] and
                    sum(contains(d['rings'][i],pt['x'],pt['y']) for i in r['rings'])%2]
            self.assertEqual(owners,[expected],(day,place))
        for day,place,owner in [
            ('1914-01-01','Budapest','monarchia'),('1921-07-25','Cluj-Napoca','magyarorszag'),
            ('1921-07-26','Cluj-Napoca','romania'),('1938-11-01','Kosice','csehszlovakia'),
            ('1938-11-02','Kosice','magyarorszag'),('1938-11-02','Bratislava','csehszlovakia'),
            ('1939-03-14','Prague','csehfold'),('1939-03-14','Bratislava','szlovakia'),
            ('1939-03-17',(23.30,48.45),'szlovakia'),('1939-03-18',(23.30,48.45),'magyarorszag'),
            ('1939-04-03',(22.35,48.86),'szlovakia'),('1939-04-04',(22.35,48.86),'magyarorszag'),
            ('1940-08-29','Cluj-Napoca','romania'),('1940-08-30','Cluj-Napoca','magyarorszag'),
            ('1940-09-07','Oradea','magyarorszag'),('1940-09-07','Timisoara','romania'),
            ('1941-04-12','Novi Sad','jugoszlavia'),('1941-04-13','Novi Sad','magyarorszag'),
            ('1941-04-15',(16.43,46.47),'jugoszlavia'),('1941-04-16',(16.43,46.47),'magyarorszag'),
            ('1941-12-31','Zagreb','jugoszlavia')]:
            probe(day,place,owner)
        probe('1941-12-31','Cluj-Napoca','romania',True)
        probe('1941-12-31','Novi Sad','jugoszlavia',True)

    def test_county_outline(self):
        d=self.layer
        ring=d['rings'][d['regionPaths']['hu1910'][0]]
        for name in ['Budapest','Cluj-Napoca','Kosice','Novi Sad','Bratislava','Zagreb','Vienna']:
            p=d['places'][name]
            self.assertEqual(contains(ring,p['x'],p['y']),name not in ('Zagreb','Vienna'),name)
