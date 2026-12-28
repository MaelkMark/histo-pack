"""Check the workbook register before passing it to the offline viewer."""
import math


def text(x):
    return isinstance(x,str) and bool(x.strip())


def strings(xs):
    return isinstance(xs,list) and bool(xs) and all(map(text,xs))


def valid(kind,e,records,data):
    if not isinstance(e,dict) or not text(e.get('title')):
        return False
    if kind=='figure':
        if 'image' in e:
            return text(e.get('alt')) and text(e.get('source')) and e['source'] in data['sources'] and not data['sources'][e['source']].get('unverified')
        return 'portrait' in records.get(str(e.get('person')),{})
    if kind=='document':
        return text(e.get('text')) and text(e.get('credit'))
    if kind=='battle-map':
        return text(e.get('event')) and e['event'] in data.get('campaigns',{})
    if kind=='remember':
        return text(e.get('text'))
    rows=e.get('rows')
    if kind in ('table','chart','family-tree'):
        if not isinstance(rows,list) or not rows:
            return False
        if kind=='chart':
            return all(isinstance(r,list) and len(r)==2 and text(r[0]) and type(r[1]) in (int,float)
                       and 0<=r[1]<=1e100 and math.isfinite(r[1]) for r in rows)
        return all(strings(r) and (kind=='family-tree' or len(r)==len(rows[0])) for r in rows)
    if kind!='quiz':
        return False
    mode=e.get('mode')
    opts=e.get('options')
    answer=e.get('answer')
    if mode!='order' and not text(e.get('why')):
        return False
    if mode=='fill':
        return strings(answer)
    if mode=='boolean':
        return type(answer) is bool
    if mode=='map':
        return text(answer) and 'country:'+answer in records
    if not strings(opts) or len(set(opts))!=len(opts) or len(opts)<2:
        return False
    if mode=='match':
        return strings(answer) and len(set(answer))==len(opts)==len(answer)
    if mode=='order':
        events=e.get('events')
        if not strings(events) or len(events)!=len(opts) or len(set(events))!=len(events):
            return False
        dates=[]
        for event in events:
            value=records.get('event:'+event,{}).get('date')
            if not isinstance(value,str):
                return False
            parts=value.lstrip('-').split('-')
            if not all(part.isdigit() for part in parts) or not 1<=len(parts)<=3:
                return False
            dates.append(((-1 if value.startswith('-') else 1)*int(parts[0]),*[int(p) for p in parts[1:]]))
        for a,b in zip(dates,dates[1:]):
            if a>=b or (a[0]==b[0] and (len(a)<2 or len(b)<2 or
                (a[1]==b[1] and (len(a)<3 or len(b)<3)))):
                return False
        return True
    if mode=='multiple':
        return strings(answer) and len(set(answer))==len(answer) and set(answer)<set(opts)
    return mode in ('single','image') and answer in opts and (mode!='image' or valid('figure',e,records,data))
