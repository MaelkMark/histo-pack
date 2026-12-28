"""Apply a reviewed regional edition without mutating raw geographic records."""
from datetime import date,timedelta
import json


def load_edition(layer, path):
    def read(suffix):
        return json.loads(path.with_name(path.stem+suffix+'.json').read_text('utf-8-sig'))

    edition=read('')
    regions=read('-regions')
    layer['places']=read('-cities')
    layer['edition']=path.stem
    layer['links'].extend(edition['links'])
    layer['dateTitles'].update(edition.get('highlights',{}))
    layer['dates']=sorted(layer['dateTitles'])
    layer['adjustedNotes']=edition['notes']+layer['adjustedNotes']
    layer['regionPaths']={}
    for name,rings in regions.items():
        refs=[]
        for ring in rings:
            if len(ring)<4 or ring[0]!=ring[-1] or not all(-180<=x<=180 and -90<=y<=90 for x,y in ring):
                raise ValueError(f'Invalid region ring: {name}')
            refs.append(len(layer['rings']))
            layer['rings'].append(ring)
        layer['regionPaths'][name]=refs
    edits=edition['changes']
    originals=layer['adjusted']
    used=set()
    result=[]
    one=timedelta(days=1)
    for row in originals:
        rules=[(i,r) for i,r in enumerate(edits) if r['source']==row['id']
               and r['from']<=row['last'] and r['to']>=row['first']]
        if not rules:
            result.append(row)
            continue
        first=date.fromisoformat(row['first'])
        after=date.fromisoformat(row['last'])+one
        cuts={first,after}
        for i,r in rules:
            a,b=date.fromisoformat(r['from']),date.fromisoformat(r['to'])
            if a>b:
                raise ValueError('Reversed edition interval')
            cuts.update((max(a,first),min(b+one,after)))
        cuts=sorted(cuts)
        for start,end in zip(cuts,cuts[1:]):
            base=dict(row,first=str(start),last=str(end-one))
            active=[(i,r) for i,r in rules if r['from']<=str(start)<=r['to']]
            if not active:
                result.append(base)
            seen=set()
            for i,r in active:
                owner=r.get('id',row['id'])
                if owner in seen:
                    raise ValueError(f'Conflicting edits for {owner} on {start}')
                seen.add(owner)
                used.add(i)
                result.append(dict(base,id=owner,hu=r.get('hu',row['hu']),en=r.get('en',row['en']),
                                   region=r['region'],rings=layer['regionPaths'][r['region']]))
    if len(used)!=len(edits):
        raise ValueError('Unmatched source or interval in edition')
    layer['adjusted']=result
    for issue in layer['borderIssues']:
        if any(c['source'] in issue['ids'] for c in edits):
            issue['rawOnly']=True
    layer['borderIssues'].extend(edition.get('issues',[]))
    layer['style']['countries'].update(edition.get('colors',{}))
    for field in ('presets','defaultPlaces','defaultFocus'):
        if field in edition:
            layer[field]=edition[field]
    return layer
