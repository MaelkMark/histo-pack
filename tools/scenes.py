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
        if not isinstance(item.get('losses',False),bool) or not isinstance(layers,dict) or not all(
                k in ('cities','routes','transfers','modern','names','legend') and isinstance(v,bool)
                for k,v in layers.items()):
            error('Invalid layer override','Use boolean values and documented layer names.')
