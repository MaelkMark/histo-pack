"""Check campaign content before adding it to a topic."""
from datetime import date
import re
from dates import SHIFT, shift


def validate(item,event):
    if not isinstance(item,dict) or not event:
        raise ValueError('Campaign needs a matching event')
    def require(ok,message):
        if not ok:
            raise ValueError(message)
    def pair(p):
        return isinstance(p,list) and len(p)==2 and all(type(v) in (float,int) for v in p) and -180<=p[0]<=180 and -90<=p[1]<=90
    years=SHIFT if str(event.get('date','')).startswith('-') else 0
    def iso(value):
        return date.fromisoformat(shift(value,years)).isoformat()
    forces=item['forces']
    require(forces and all(re.fullmatch('[a-z0-9-]+',k) and len(v)==3 and re.fullmatch('#[0-9a-fA-F]{6}',v[2]) for k,v in forces.items()),'Use force ids with localized names and hex colors')
    stages=item['stages']
    require(all(len(row)==3 and all(isinstance(t,str) and t.strip() for t in row) for row in stages),'Use a date and two stage labels')
    dates=[iso(x[0]) for x in stages]
    require(dates and dates==sorted(set(dates)) and dates[0]==iso(event['date']) and dates[-1]==iso(event['end']),'Order stages from event start through end')
    require(pair(item['focus'][:2]) and 1<=item['focus'][2]<=64,'Invalid campaign camera')
    for row in item['moves']+item.get('pockets',[]):
        require(row['force'] in forces and type(row['start']) is int and type(row['end']) is int and
                0<=row['start']<=row['end']<len(stages),'Unknown force or invalid stage')
    for pocket in item.get('pockets',[]):
        require(pair(pocket['center']) and all(type(pocket[k]) in (int,float) and 0<pocket[k]<=900 for k in ('rx','ry')),'Check pocket location and radii')
    for m in item['moves']:
        require(isinstance(m.get('overview',True),bool),'Set overview to true or false')
        require(all(isinstance(m[k],str) and m[k] for k in ('hu','en')),'Missing unit label')
        require(m['force'] in forces and m['type'] in ('advance','retreat','line') and
                0<=m['start']<=m['end']<len(stages) and len(m['path'])==3 and all(pair(p) for p in m['path']),'Check route, force and stage indices')
    for s in item['sites']:
        require(all(isinstance(s[k],str) and s[k] for k in ('title','summary','body')),'Missing site details')
        require(s['icon'] in ('khanda','ship','anchor','jet-fighter','star','explosion','shield-halved') and
                pair([s['x'],s['y']]) and s['forces'] and all(k in forces for k in s['forces']) and
                dates[0]<=iso(s['first'])<=iso(s['last'])<=dates[-1]
                and s['sources'] and all(k in item['sources'] for k in s['sources']),'Check marker icon, coordinates, participants, dates and sources')
    for row,stamp in zip(stages,dates):
        row[0]=stamp
    for s in item['sites']:
        s['first'],s['last']=iso(s['first']),iso(s['last'])
    return item
