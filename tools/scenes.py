"""Validate content-only scene overrides; unlisted events use the topic view."""
from datetime import date
import math
from dates import SHIFT, shift


def validate_scenes(scenes,records,report,line,atlas=None):
    countries = {r['id'] for r in (atlas.get('adjusted') or atlas.get('records', []))} if atlas else None
    for name,item in scenes.items():
        def error(message,fix):
            report('scenes.json',line('scenes.json',name),'SCENE',message,fix)
        if 'event:'+name not in records:
            error('Unknown event: '+name,'Use the stem of an event Markdown file.')
        if not isinstance(item,dict) or set(item)-{'date','focus','places','arrows','losses','layers','activeCountries','relatedCountries'}:
            error('Invalid scene fields','Use date, focus, places, arrows, losses, layers, activeCountries or relatedCountries.')
            continue
        seen = set()
        for role in ('activeCountries', 'relatedCountries'):
            ids = item.get(role, [])
            if not isinstance(ids, list) or not all(isinstance(k, str) and k.strip() for k in ids):
                error('Bad '+role, 'Supply an array of atlas country IDs.')
                continue
            for country in ids:
                if country in seen:
                    error('Repeated country: '+country, 'List each country once, in its strongest role.')
                if countries is not None and country not in countries:
                    error('Unknown country: '+country, 'Use an ID from the atlas, not a city or translated name.')
                seen.add(country)
        if 'date' in item:
            try:
                stamp=item['date']
                years=atlas.get('yearShift',0) if atlas else SHIFT if stamp.startswith('-') else 0
                stamp=shift(stamp,years)
                if date.fromisoformat(stamp).isoformat()!=stamp or atlas and not atlas['first']<=stamp<=atlas['last']:
                    raise ValueError
                item['date']=stamp
            except (TypeError,ValueError,AttributeError):
                error('Bad scene date','Use YYYY-MM-DD inside the atlas range.')
        if 'focus' in item:
            f=item['focus']
            if not (isinstance(f,list) and len(f)==3 and all(type(x) in (float,int) and math.isfinite(x) for x in f)
                    and -180<=f[0]<=180 and -90<=f[1]<=90 and 1<=f[2]<=64):
                error('Bad camera','Supply [longitude, latitude, zoom from 1 to 64].')
        places=item.get('places',[])
        if not isinstance(places,list) or not all(isinstance(k,str) and k.strip() for k in places):
            error('Bad places','Supply an array of city IDs.')
            continue
        if atlas:
            for k in places:
                if k not in atlas.get('places',{}):
                    error('Unknown place: '+k,'Use a city ID from this atlas.')
        arrows=item.get('arrows',[])
        if not isinstance(arrows,list) or not all(isinstance(path,list) and len(path)>=2 and
                all(k in places for k in path) for path in arrows):
            error('Invalid arrow','Each route needs two or more IDs from places.')
        layers=item.get('layers',{})
        validate_losses(item,records.get('event:'+name),atlas,error)
        if not isinstance(layers,dict) or not all(
                k in ('cities','routes','transfers','modern','names','legend') and isinstance(v,bool)
                for k,v in layers.items()):
            error('Invalid layer override','Use boolean values and documented layer names.')


def validate_losses(item,event,atlas,error):
    losses=item.get('losses',False)
    if isinstance(losses,bool):
        if losses and atlas and 'hu1921' not in atlas.get('regionPaths',{}):
            error('This atlas has no built-in loss outlines','Use {"country": "ID", "since": "YYYY-MM-DD"}.')
        return
    if not (isinstance(losses,dict) and set(losses)=={'country','since'}
            and all(isinstance(v,str) and v for v in losses.values())):
        error('Bad losses','Supply {"country": "ID", "since": "YYYY-MM-DD"}.')
        return
    if not atlas:
        return
    try:
        since=shift(losses['since'],atlas.get('yearShift',0))
        if date.fromisoformat(since).isoformat()!=since or not atlas['first']<=since<=atlas['last']:
            raise ValueError
        losses['since']=since
    except ValueError:
        error('Bad losses date','Use YYYY-MM-DD inside the atlas range.')
        return
    rows=atlas.get('adjusted') or atlas.get('records',[])
    if not any(r['id']==losses['country'] and r['first']<=since<=r['last'] for r in rows):
        error('No border for '+losses['country']+' on the losses date','Use a country ID visible on that date.')
    day=item.get('date')
    if not day and event and isinstance(event.get('date'),str):
        try:
            day=shift(event['date'],atlas.get('yearShift',0))
        except ValueError:
            return
    # A month or year precision date is shown at its first day.
    if isinstance(day,str) and since>=day+'-01-01'[len(day)-4:]:
        error('The losses date is not before the scene date','Choose an earlier since date.')
