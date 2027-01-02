"""Validate one topic; stdout is a JSON array, exit code 1 means invalid input."""
import argparse
import base64
import calendar
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from scale import validate_scale
from markup import parse, links

SCHEMA = json.loads((Path(__file__).resolve().parents[1]/'templates/schema.json').read_text('utf-8-sig'))
ID = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')


def url(value):
    try:
        p = urlsplit(value)
        return bool(p.scheme in ('http','https') and p.hostname and not p.username
                    and p.port != 0 and not re.search(r'[\s\\\x00-\x1f]',value))
    except ValueError:
        return False


def date(value):
    if not isinstance(value,str) or not re.fullmatch(r'-?\d{4,6}(-\d\d(-\d\d)?)?',value):
        return None
    y,m,d = (list(map(int,value.lstrip('-').split('-')))+[1,1])[:3]
    if y and 1<=m<=12 and 1<=d<=calendar.monthrange(y,m)[1]:
        return (-y if value.startswith('-') else y,m,d)


def valid(value, kind):
    if kind=='date':
        return bool(date(value))
    if kind=='positive integer':
        return type(value) is int and value>0
    if kind=='boolean':
        return type(value) is bool
    if kind=='roles':
        return isinstance(value,list) and bool(value) and all(
            isinstance(r,dict) and set(r)<={'name','short','period'} and 'name' in r
            and all(isinstance(s,str) and s.strip() for s in r.values()) for r in value)
    if kind in ('ids','strings'):
        return isinstance(value,list) and bool(value) and all(
            isinstance(s,str) and (ID.fullmatch(s) if kind=='ids' else s.strip()) for s in value)
    return isinstance(value,str) and bool(value.strip())


def local_image(folder,name):
    if not isinstance(name,str) or not re.fullmatch(r'images/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)',name):
        raise ValueError
    photo=(folder/name).resolve(strict=True)
    if not photo.is_relative_to(folder.resolve()):
        raise ValueError
    raw=photo.read_bytes()
    mime={'jpg':'jpeg','jpeg':'jpeg','webp':'webp','png':'png'}[photo.suffix[1:]]
    if not raw.startswith({'jpeg':b'\xff\xd8\xff','png':b'\x89PNG\r\n\x1a\n','webp':b'RIFF'}[mime]) or (mime=='webp' and raw[8:12]!=b'WEBP'):
        raise ValueError
    return 'data:image/'+mime+';base64,'+base64.b64encode(raw).decode('ascii')


def load(folder, *, memory_demo=False, atlas=None):
    errors, records, origins = [], {}, {}
    def report(file,line,code,message,fix):
        errors.append(dict(file=file,line=line,code=code,message=message,fix=fix))

    def read(file):
        try:
            return (folder/file).read_text('utf-8-sig')
        except (OSError,UnicodeError):
            report(file,1,'READ','Cannot read file','Provide a readable UTF-8 file.')
            return ''

    def obj(text,file):
        try:
            result = json.loads(text)
        except json.JSONDecodeError as e:
            report(file,e.lineno,'JSON',e.msg,f'Correct JSON at column {e.colno}.')
            return {}
        if not isinstance(result,dict):
            report(file,1,'OBJECT','Expected an object','Use a JSON object with named fields.')
            return {}
        return result

    preferences = 'preferences.json'
    prefs = obj(read(preferences), preferences) if (folder/preferences).exists() else {}
    descriptions = prefs.get('descriptions', {})
    length = descriptions.get('length', prefs.get('length', 'medium')) if isinstance(descriptions, dict) else None
    minimum = {'short': 2, 'medium': 4, 'long': 6}.get(str(length))
    if minimum is None:
        report(preferences,1,'LENGTH','Invalid description length',
               'Set descriptions.length to short, medium or long.')
        minimum = 4

    def field_line(file,key,start=1):
        if file.endswith('.md') or not (folder/file).is_file():
            return start
        lines = read(file).splitlines()
        return next((i for i,s in enumerate(lines,start=1) if i>=start and
                     re.search(re.escape(json.dumps(key))+r'\s*:',s)),start)

    def fields(item,kind,file,line=1):
        schema = SCHEMA[kind]
        if not isinstance(item,dict):
            report(file,line,'OBJECT',kind,'Use an object with named fields.')
            return False
        for key in schema['required']:
            if key not in item:
                report(file,line,'REQUIRED',f'Missing {key}',f'Add {key} to {kind} metadata.')
        start = line
        for key,value in item.items():
            line = field_line(file,key,start)
            field_type = SCHEMA['types'].get(key,'string')
            if key not in schema['required']+schema['optional']:
                report(file,line,'FIELD',f'Unknown field: {key}', 'Remove or correct the field name.')
            elif key=='timeline':
                validate_scale(value,report)
            elif not valid(value,field_type):
                fix = ('Use a real calendar date: YYYY, YYYY-MM or YYYY-MM-DD.'
                       if field_type=='date' else f'Provide a valid {field_type} for {key}.')
                report(file,line,'TYPE',f'Invalid {key}: {value}',fix)
            elif key=='color' and not re.fullmatch(r'#[0-9a-fA-F]{6}',value):
                report(file,line,'COLOR','Invalid country color','Use # followed by six hexadecimal digits.')
            elif key=='url' and not url(value):
                report(file,line,'URL','Invalid address','Use an absolute https:// URL.')
        return True

    data = obj(read('topic.json'),'topic.json')
    fields(data,'topic','topic.json')
    data.setdefault('lang','hu')
    if not isinstance(data['lang'],str) or not re.fullmatch(r'[a-z]{2,3}(?:-[A-Z]{2})?',data['lang']):
        report('topic.json',field_line('topic.json','lang'),'LANG','Invalid document language','Use a language code such as hu, en, fr or fr-CA.')
    if 'uiLang' in data and data['uiLang'] not in ('hu','en'):
        report('topic.json',field_line('topic.json','uiLang'),'LANG','Unsupported controls','Use hu or en for uiLang.')
    if atlas is None and (folder/'map.json').is_file():
        from make_atlas import load_map
        try:
            atlas = data['atlas'] = load_map(folder)
            if atlas.get('missingNames'):
                report('map.json',field_line('map.json','countries'),'MAP_NAMES',
                       f"Missing country labels for {data['lang']}: "+', '.join(atlas['missingNames']),
                       'Add an id and a name in the document language under countries for every listed dataset key, including unchanged spellings.')
        except (ValueError,OSError,KeyError,TypeError,AttributeError) as error:
            report('map.json',1,'MAP',str(error),'Check map.json against templates/MAP.md.')

    for kind,file in [('source','sources.json'),('country','countries.json')]:
        text = read(file) if kind=='source' or (folder/file).exists() else '{}'
        entries = obj(text,file)
        for key,item in entries.items():
            line = field_line(file,key)
            if not ID.fullmatch(key):
                report(file,line,'ID',key,'Use lowercase letters, digits and internal hyphens.')
            if fields(item,kind,file,line) and kind=='country':
                records['country:'+key] = item
                origins['country:'+key] = file,line
        if kind=='source':
            data['sources'] = entries
            entries['unverified'] = {'unverified':True}
            if memory_demo:
                entries['demo-memory'] = {'unverified':True}

    orders = set()
    for directory,kind in SCHEMA['folders'].items():
        for path in sorted((folder/directory).glob('*.md')):
            file = path.relative_to(folder).as_posix()
            lines = read(file).splitlines()
            item = obj(lines[0] if lines else '',file)
            fields(item,kind,file)
            if kind=='person' and ('portrait' in item or 'portraitSource' in item):
                credit=item.get('portraitSource')
                if not isinstance(credit,str) or credit not in data['sources'] or data['sources'][credit].get('unverified'):
                    report(file,1,'PORTRAIT_SOURCE','Missing portrait credit','Set portraitSource to a source ID in sources.json.')
                name=item.get('portrait')
                try:
                    item['portrait']=local_image(folder,name)
                except (ValueError,OSError,RuntimeError):
                    report(file,1,'PORTRAIT','Invalid local portrait','Provide images/name.jpg, .png or .webp inside the topic, or omit both portrait fields for initials.')
            if kind=='person':
                if ('role' in item)==('roles' in item):
                    report(file,1,'ROLE','Give roles, or the legacy role, exactly once',
                           'Use "roles": [{"name": "...", "period": "..."}]; omit period when it has no interval.')
                elif 'role' in item:
                    item['roles'] = [{'name':str(item.pop('role'))}]
            if not ID.fullmatch(path.stem):
                report(file,1,'ID',path.stem,'Rename with lowercase letters, digits and internal hyphens.')
            key = kind+':'+path.stem
            records[key] = item
            origins[key] = file,1
            item['blocks'] = parse(lines[1:],lambda *args: report(file,*args))
            paragraphs = [b for b in item['blocks'] if b['type']=='paragraph']
            if not paragraphs or item['blocks'][0]['type']!='paragraph':
                report(file,2,'LEAD','Missing lead','Begin with a lead paragraph after metadata.')
            if kind=='event' and len(paragraphs)<=minimum:
                report(file,len(lines) or 1,'BODY',f'{max(0,len(paragraphs)-1)} body paragraphs',
                       f'Write a lead and at least {minimum} body paragraphs separated by blank lines.')
            for a,b in [('date','end'),('born','died')]:
                first,last = date(item.get(a)),date(item.get(b))
                if first and last and first>last and not item[a].startswith(item[b]+'-'):
                    report(file,1,'ORDER',f'{b} precedes {a}',f'Correct {a} or {b}.')
            if kind=='section' and type(item.get('order')) is int:
                if item['order'] in orders:
                    report(file,1,'ORDER','Duplicate reading order','Choose an unused section order.')
                orders.add(item['order'])

    def reference(kind,target,file,line):
        if not isinstance(target,str):
            return
        if kind=='url' and ((target in data['sources'] and not data['sources'][target].get('unverified')) or url(target)):
            return
        if kind=='url':
            report(file,line,'URL','Unknown or unsafe URL','Use a source id or an absolute https:// address.')
            return
        if kind+':'+target not in records:
            report(file,line,'REFERENCE',f'Unknown {kind}: {target}',f'Correct the id or add the missing {kind} record.')

    for key,item in records.items():
        file,line = origins[key]
        if isinstance(item.get('sources'),list):
            for source in item['sources']:
                if isinstance(source,str) and source not in data['sources']:
                    report(file,line,'SOURCE',f'Unknown source: {source}','Add it to sources.json or correct its id.')
        if isinstance(item.get('countries'),list):
            for country in item['countries']:
                reference('country',country,file,line)
        if 'event' in item:
            reference('event',item['event'],file,line)
        if key.startswith('country:'):
            continue
        for block in item.get('blocks',[]):
            if block['type']=='embed':
                if not key.startswith('section:'):
                    report(file,block['line'],'EMBED','Not a section','Move this embed to a textbook section.')
            if 'event' in block:
                if key.startswith('section:'):
                    reference('event',block['event'],file,block['line'])
                else:
                    report(file,block['line'],'ANCHOR','Not a section','Remove {event:id}; only textbook paragraphs take it.')
            for link in links(block):
                reference(link['kind'],link['target'],file,link['line'])
    if not any(k.startswith('event:') for k in records):
        report('topic.json',1,'EVENT','No events','Add an event Markdown file under events/.')
    for key,kind in [('start','event'),('sidebar','person')]:
        if key in data:
            reference(kind,data[key],'topic.json',field_line('topic.json',key))
    if (folder/'scenes.json').is_file():
        from scenes import validate_scenes
        data['scenes']=obj(read('scenes.json'),'scenes.json')
        validate_scenes(data['scenes'],records,report,field_line,atlas)
    for path in sorted((folder/'campaigns').glob('*.json')):
        from campaign import validate
        file=path.relative_to(folder).as_posix()
        campaign=obj(read(file),file)
        try:
            if campaign.get('event')!=path.stem or any(data['sources'].get(k)!=s for k,s in campaign['sources'].items()):
                raise ValueError('Match the event filename and source register')
            data.setdefault('campaigns',{})[path.stem]=validate(campaign,records.get('event:'+path.stem))
        except (ValueError,TypeError,KeyError,IndexError,AttributeError) as error:
            report(file,1,'CAMPAIGN',str(error),'Check campaign stages, forces, markers and source IDs.')
    from workbook import valid as valid_embed
    register='embeds.json'
    embeds=obj(read(register),register) if (folder/register).is_file() else {}
    for name,e in embeds.items():
        if isinstance(e,dict) and 'image' in e:
            try:
                e['image']=local_image(folder,e['image'])
            except (ValueError,OSError,RuntimeError):
                report(register,field_line(register,name),'IMAGE',name,'Provide a local images/name.jpg, .png or .webp.')
    for key,item in records.items():
        for b in item.get('blocks',[]):
            if b['type']!='embed':
                continue
            name=b['kind']+':'+b['target']
            if not valid_embed(b['kind'],embeds.get(name),records,data):
                report(origins[key][0],b['line'],'EMBED','Missing or invalid '+name,'Check embeds.json against templates/WORKBOOK.md.')
            elif b['kind']=='battle-map' or embeds[name].get('mode')=='map':
                data['needsAtlas']=True
                if atlas and embeds[name].get('mode')=='map':
                    day=atlas['initial']
                    if not any(r['id']==embeds[name]['answer'] and r['first']<=day<=r['last']
                               for r in atlas.get('adjusted') or atlas['records']):
                        report(register,field_line(register,name),'MAP_ANSWER',name,'Choose a country visible on the initial atlas date.')
    if embeds:
        data['embeds']=embeds
    if (folder/'test.json').is_file():
        from exam import validate_exam
        raw=read('test.json')
        data['exam']=obj(raw,'test.json')
        validate_exam(data,records,raw,report,atlas)
    data['records'] = records
    return data, errors


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    problems = load(parser.parse_args().folder)[1]
    print(json.dumps(problems,indent=2))
    raise SystemExit(bool(problems))
