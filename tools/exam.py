"""Validate the optional exam and bind evidence to a visible record."""
from workbook import valid as valid_embed
from dates import shift
import re


def text(s):
    return isinstance(s,str) and bool(s.strip())


def labels(xs):
    return isinstance(xs,list) and xs and all(map(text,xs)) and len(set(xs))==len(xs)


def validate_exam(data,records,raw,report,atlas):
    sections=data['exam'].get('sections')
    def error(line,msg,fix):
        report('test.json',line,'EXAM',msg,fix)
    if not isinstance(sections,list) or not sections or not text(data['exam'].get('description')):
        return error(1,'Missing test outline','Supply description and nonempty sections.')
    positions=iter(m.start() for m in re.finditer(r'"prompt"\s*:',raw))
    for i,s in enumerate(sections,1):
        if not (isinstance(s,dict) and text(s.get('title')) and isinstance(s.get('questions'),list) and s['questions']):
            error(1,f'Section {i}','Provide a title and questions array.')
            continue
        for j,q in enumerate(s['questions'],1):
            line=raw.count('\n',0,next(positions,0))+1
            def fail(fix):
                error(line,f'Question {i}.{j}',fix)
            if not isinstance(q,dict) or not all(text(q.get(k)) for k in ('prompt','topic','explanation','source','evidence','type')):
                fail('Supply prompt, topic, explanation, source, evidence and type.')
                continue
            record=records.get(q['source'])
            if not record or q['source'].split(':')[0] not in ('section','event','person','term') or not any(
                    q['evidence'] in v for v in strings(record.get('blocks',[]))):
                fail('Reference a document entry and quote supporting text verbatim in evidence.')
            t,o,a=q['type'],q.get('options'),q.get('answer')
            if t=='input':
                if 'options' in q or 'items' in q or 'optionTypes' in q:
                    fail('Input tasks have no options, optionTypes or items.')
                if q.get('inputType') not in ('year','person','term'):
                    fail('Set inputType to year, person or term.')
                if not labels(a) or any(len(value)>120 for value in a):
                    fail('Supply answer as a list of accepted short spellings (canonical answer first).')
                if type(q.get('points')) is not int or q['points']!=1:
                    fail('Use 1 point for a short input task.')
                continue
            if t not in ('match','group','gap','source','figure','map') and 'items' in q:
                fail('Remove items from choice and sequence tasks.')
            if not labels(o) or len(o)<2 or not isinstance(a,list) or not a or not all(type(x)==int and 0<=x<len(o) for x in a):
                fail('Use distinct options and a nonempty array of zero-based answer indices.')
                continue
            points=len(a)
            if t in ('single','boolean'):
                points=q.get('points')
                if len(a)!=1 or (t=='boolean' and len(o)!=2):
                    fail('Provide one answer; boolean requires two choices.')
            elif t=='multiple':
                if len(set(a))!=len(a):
                    fail('Remove duplicate correct choices.')
            elif t in ('order','chain'):
                points-=1
                if sorted(a)!=list(range(len(o))):
                    fail('Use every option exactly once in the solution.')
                if t=='order':
                    ids=q.get('events')
                    if len(o)<5:
                        fail('Order at least five events.')
                    if not labels(ids) or len(ids)!=len(o) or any('event:'+v not in records for v in ids):
                        fail('Link each option to its event ID.')
                    else:
                        def date(x):
                            v=records['event:'+ids[x]]['date']
                            return (int(re.match(r'-?\d+',v)[0]),*map(int,v.lstrip('-').split('-')[1:]))
                        if any(date(x)>=date(y) for x,y in zip(a,a[1:])):
                            fail('Sort the answer by ascending event dates.')
            elif t in ('match','group','gap','source','figure','map'):
                if not labels(q.get('items')) or len(q['items'])!=len(a):
                    fail('Supply one distinct item per answer.')
                    continue
                if t=='match' and len(set(a))!=len(a):
                    fail('Match each option at most once.')
                kinds=q.get('optionTypes')
                if kinds is not None and not (isinstance(kinds,list) and len(kinds)==len(o) and all(map(text,kinds))):
                    fail('Give optionTypes one type name (date, person, place, number, term...) per option.')
                    continue
                if t!='group':
                    kinds=kinds or ['any']*len(o)
                    for kind in sorted({kinds[x] for x in a}):
                        spare=sum(k==kind for k in kinds)-len({x for x in a if kinds[x]==kind})
                        if spare<2:
                            fail(f'Add at least {2-spare} more unused option(s) of type "{kind}".')
                if t=='source' and not text(q.get('passage')):
                    fail('Supply a source passage.')
                if t=='figure' and (not text(q.get('embed')) or not q['embed'].startswith(('chart:','figure:')) or not valid_embed(q['embed'].split(':')[0],data.get('embeds',{}).get(q['embed']),records,data)):
                    fail('Reference a chart or figure in embeds.json.')
                if t=='map':
                    data['needsAtlas']=True
                    map_task(q,atlas,fail)
            else:
                fail('Use a type from templates/TEST.md.')
            if type(q.get('points'))!=int or q['points']<1 or q['points']!=points:
                fail(f'Use {points} points.' if type(points)==int and points>0 else 'Supply positive integer points.')


def map_task(q,atlas,fail):
    """A political map with a highlighted country and/or numbered markers."""
    marks,highlight=q.get('markers'),q.get('highlight')
    if marks is None and not text(highlight):
        return fail('Supply highlight (a country id) or numbered markers.')
    if marks is not None and not (isinstance(marks,list) and len(marks)==len(q['items']) and all(
            isinstance(m,dict) and (set(m)=={'country'} and text(m['country']) or set(m)=={'lon','lat'}
            and all(type(v) in (int,float) for v in m.values())) for m in marks)):
        return fail('markers needs one {"country":id} or {"lon":..,"lat":..} per item, in item order.')
    if not atlas:
        return
    day=atlas['initial']
    if 'date' in q:
        try:
            day=q['date']=shift(q['date'],atlas.get('yearShift',0))
            if len(day)!=10 or not atlas['first']<=day<=atlas['last']:
                raise ValueError
        except (ValueError,TypeError):
            return fail('Use a map date YYYY-MM-DD inside the atlas range.')
    visible={r['id'] for r in atlas.get('adjusted') or atlas['records'] if r['first']<=day<=r['last']}
    for country in [highlight]+[m.get('country') for m in marks or []]:
        if country and country not in visible:
            fail(f'"{country}" is not on the map on that day. Visible ids: {", ".join(sorted(visible))}')
    west,south,east,north=atlas['bounds']
    if 'bounds' in q:
        bounds=q['bounds']
        if not (isinstance(bounds,list) and len(bounds)==4 and all(type(v) in (int,float) for v in bounds)
                and west<=bounds[0]<bounds[2]<=east and south<=bounds[1]<bounds[3]<=north):
            return fail('Keep question bounds [west, south, east, north] within the atlas.')
        west,south,east,north=bounds
    if marks:
        if any('lon' in m and not (west<m['lon']<east and south<m['lat']<north) for m in marks):
            fail('Keep every marker inside the map bounds.')


def strings(value):
    if isinstance(value,str):
        yield value
    elif isinstance(value,(list,dict)):
        for child in value if isinstance(value,list) else value.values():
            yield from strings(child)
