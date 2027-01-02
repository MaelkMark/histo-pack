import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from validate import load
from markup import parse, links
from bundle import bundle


class TopicTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root/'events').mkdir()
        (self.root/'topic.json').write_text('{"title":"Test"}','utf8')
        (self.root/'sources.json').write_text('{"ref":{"title":"Source","url":"https://example.org"}}','utf8')
        self.file = self.root/'events/test.md'
        self.text = '{"title":"Event","sources":["ref"],"category":"A","date":"2000-02-29"}\nLead\n\nOne\n\nTwo\n\nThree\n\nFour'
        self.file.write_text(self.text,'utf8')

    def test_label_coverage_follows_document_language(self):
        from unittest.mock import patch
        (self.root/'map.json').write_text('{}','utf8')
        for lang in ('hu','en','fr'):
            (self.root/'topic.json').write_text(json.dumps({'title':'Test','lang':lang}),'utf8')
            with patch('make_atlas.load_map',return_value={'missingNames':['Germany']}):
                errors=load(self.root)[1]
                self.assertEqual([e['code'] for e in errors],['MAP_NAMES'])
                self.assertIn(lang+': Germany',errors[0]['message'])
                self.assertNotIn('Hungarian',errors[0]['fix'])

    def test_paragraph_event_markers(self):
        def check(lines):
            errors=[]
            blocks=parse(lines,lambda line,code,*_: errors.append(code))
            return blocks,errors
        for lines in (['{event:test} Text'],['{event:test}','Text']):
            blocks,errors=check(lines)
            self.assertEqual((blocks[0]['event'],blocks[0]['parts'],errors),('test',['Text'],[]))
        for lines in (['Text {event:test}'],['{event:test}']):
            self.assertEqual(check(lines)[1],['ANCHOR'])
        (self.root/'sections').mkdir()
        section=self.root/'sections/s.md'
        meta='{"title":"S","chapter":"C","order":1,"sources":["ref"]}\n'
        for name,codes in [('test',[]),('missing',['REFERENCE'])]:
            section.write_text(meta+'{event:'+name+'} Lead','utf8')
            self.assertEqual([e['code'] for e in load(self.root)[1]],codes)
        section.unlink()
        self.file.write_text(self.text.replace('One','{event:test} One'),'utf8')
        self.assertEqual([e['code'] for e in load(self.root)[1]],['ANCHOR'])

    def test_description_lengths(self):
        prefs=self.root/'preferences.json'
        for length,count in [('short',2),('medium',4),('long',6)]:
            prefs.write_text(json.dumps({'length':'long','descriptions':{'length':length}}),'utf8')
            for n in (count-1,count):
                self.file.write_text(self.text.split('\n')[0]+'\nLead'+'\n\nBody'*n,'utf8')
                self.assertEqual([e['code'] for e in load(self.root)[1]],['BODY'] if n<count else [])
        prefs.write_text('{"length":"short"}','utf8')
        self.file.write_text(self.text.split('\n\nThree')[0],'utf8')
        self.assertEqual(load(self.root)[1],[])

    def test_person_roles(self):
        (self.root/'people').mkdir()
        person=self.root/'people/p.md'
        def check(fields):
            person.write_text(json.dumps(dict(title='P',sources=['ref'],**fields))+'\nLead','utf8')
            data,errors=load(self.root)
            return data['records']['person:p'],[e['code'] for e in errors]
        roles=[{'name':'A','period':'1945–1953'},{'name':'B'}]
        self.assertEqual(check({'roles':roles,'groups':['elnök']})[1],[])
        record,codes=check({'role':'Old, two'})
        self.assertEqual((record['roles'],codes),([{'name':'Old, two'}],[]))
        for bad in ({},{'role':'A','roles':roles}):
            self.assertEqual(check(bad)[1],['ROLE'])
        for bad in ([],['A'],[{'period':'1945'}],[{'name':''}],[{'name':'A','years':'1945'}]):
            self.assertEqual(check({'roles':bad})[1],['TYPE'])

    def test_default_and_language(self):
        data,errors=load(self.root)
        self.assertEqual(errors,[])
        self.assertEqual(data['lang'],'hu')
        (self.root/'topic.json').write_text('{\n"title":"Test",\n"lang":"fr"}','utf8')
        self.assertEqual(load(self.root)[1],[])
        (self.root/'topic.json').write_text('{\n"title":"Test",\n"lang":"bad code"}','utf8')
        self.assertEqual(load(self.root)[1][0]['line'],3)

    def test_workbook_reference_and_answers(self):
        (self.root/'sections').mkdir()
        (self.root/'sections/a.md').write_text('{"title":"Test","chapter":"One","order":1,"event":"test","sources":["ref"]}\nLead\n\n![[quiz:q]]','utf8')
        quiz=dict(title='Who?',mode='single',options=['a','b'],why='Reason',answer='c')
        for answer in ['c',None,[],'b']:
            quiz['answer']=answer
            (self.root/'embeds.json').write_text(json.dumps({'quiz:q':quiz}),'utf8')
            errors=load(self.root)[1]
            self.assertEqual([(e['code'],e['line']) for e in errors],[] if answer=='b' else [('EMBED',4)])

    def test_order_quiz_requires_distinct_chronological_event_dates(self):
        from workbook import valid
        quiz=dict(title='Order',mode='order',options=['A','B'],events=['a','b'])
        records={'event:a':{'date':'1920-06-04'},'event:b':{'date':'1920-06-05'}}
        self.assertTrue(valid('quiz',quiz,records,{}))
        for events,dates in [
            (['a'],['1920-06-04','1920-06-05']),
            (['a','missing'],['1920-06-04','1920-06-05']),
            (['a','a'],['1920-06-04','1920-06-05']),
            (['a','b'],['1920-06-05','1920-06-04']),
            (['a','b'],['1920-06','1920-06-05']),
            (['a','b'],['1920','1920-06-05']),
        ]:
            quiz['events']=events
            records['event:a']['date'],records['event:b']['date']=dates
            self.assertFalse(valid('quiz',quiz,records,{}),events)

    def test_broken(self):
        for old,new,code,line in [
            ('2000','1900','TYPE',1),('One','[[term:missing|X]]','REFERENCE',4),
            ('Two','[[person:id]]','LINK_SYNTAX',6),('ref','absent','SOURCE',1),
            ('Three','[[url:javascript:alert(1)|X]]','URL',8),
            ('Four','','BODY',9),('Lead','## Not a lead','LEAD',2),
            ('Four','![[chart:test]]','EMBED',10)]:
            with self.subTest(code=code):
                self.file.write_text(self.text.replace(old,new),'utf8')
                errors=load(self.root)[1]
                self.assertIn((code,line),[(e['code'],e['line']) for e in errors])
                self.assertTrue(all(e['fix'] and e['file']=='events/test.md' for e in errors))

    def test_links_and_table(self):
        table=parse(['| Key |','| --- |','| [[term:id|Title]] |'],self.fail)[0]
        self.assertEqual(list(links(table))[0]['target'],'id')
        for kind in ('country','event','person','term','url'):
            block=parse(['[['+kind+':id|Test]]'],self.fail)[0]
            self.assertEqual(list(links(block))[0]['kind'],kind)

    def test_safe_output(self):
        self.file.write_text(self.text+' </script><script>1</script>','utf8')
        out=self.root/'test.html'
        bundle(self.root,out)
        self.assertEqual(out.read_text('utf8').count('<script>'),1)
        self.file.write_text('broken','utf8')
        with self.assertRaises(SystemExit):
            bundle(self.root,out)
        self.assertIn('Event',out.read_text('utf8'))
