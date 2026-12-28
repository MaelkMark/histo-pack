import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from exam import validate_exam


def check(**question):
    q=dict(topic='tag',source='event:x',evidence='quotation',prompt='?',explanation='why')
    q.update(question)
    data=dict(exam=dict(description='Test',sections=[dict(title='A',questions=[q])]))
    atlas=dict(first='1200-01-01',last='1300-01-01',initial='1241-01-01',bounds=[0,0,10,10],
               records=[dict(id='hungary',first='1200-01-01',last='1300-01-01')])
    errors=[]
    validate_exam(data,{'event:x':dict(blocks=['quotation'])},json.dumps(data,indent=2),
                  lambda *args:errors.append(args),atlas)
    return errors


class ExamValidation(unittest.TestCase):
    def test_item_selects_need_spare_options_of_each_type(self):
        task=dict(type='gap',items=['a','b'],answer=[0,2],points=2,options=['1','2','x','y','z'],
                  optionTypes=['date','date','person','person','person'])
        self.assertIn('type "date"',check(**task)[0][4])
        task.update(options=['1','2','3','x','y','z'],answer=[0,3],
                    optionTypes=['date']*3+['person']*3)
        self.assertEqual(check(**task),[])

    def test_map_markers(self):
        task=dict(type='map',items=['1','2'],answer=[0,1],points=2,options=['a','b','c','d'],
                  markers=[{'country':'hungary'},{'lon':5,'lat':5}])
        self.assertEqual(check(**task),[])
        for markers in ([{'country':'hungary'}],[{'country':'mars'},{'lon':5,'lat':5}],
                        [{'country':'hungary'},{'lon':50,'lat':5}]):
            with self.subTest(markers=markers):
                self.assertTrue(check(**{**task,'markers':markers}))

    def test_bad_questions(self):
        for change in [dict(points=0),dict(answer=[2]),dict(source='event:missing'),
                       dict(evidence='not in the document'),dict(type='unknown'),
                       dict(type='order',events=['x','y']),dict(type='match',items=[])]:
            with self.subTest(change=change):
                q=dict(type='single',options=['a','b'],answer=[0],points=2,topic='tag',
                       source='event:x',evidence='quotation',prompt='?',explanation='why')
                q.update(change)
                data=dict(exam=dict(description='Test',sections=[dict(title='A',questions=[q])]))
                errors=[]
                validate_exam(data,{'event:x':dict(blocks=['quotation'])},json.dumps(data,indent=2),
                              lambda *args:errors.append(args),None)
                self.assertTrue(errors)
                self.assertGreater(errors[0][1],1)
