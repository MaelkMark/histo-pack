"""Crosswalk by source series, literal name and date. Never assume name equality."""
from datetime import date, timedelta
import re


def identify(layer, rules):
    output = []
    for row in layer['records']:
        first = max(row['start'],layer['first'])
        last = min(row['end'],layer['last'])
        cursor = date.fromisoformat(first)
        for rule in sorted(rules,key=lambda r:r['start']):
            if (rule['code'],rule['name']) != (row['code'],row['name']):
                continue
            start,end = max(first,rule['start']),min(last,rule['end'])
            if start>end:
                continue
            if date.fromisoformat(start)!=cursor:
                raise ValueError(f"{row['name']}: gap or ambiguous identity at {cursor}")
            if not re.fullmatch('[a-z0-9-]+',rule['id']) or not rule['hu'] or not rule['en']:
                raise ValueError(f"Bad identity for {row['name']}")
            output.append(dict(row,first=start,last=end,id=rule['id'],hu=rule['hu'],en=rule['en']))
            cursor = date.fromisoformat(end)+timedelta(days=1)
        if cursor<=date.fromisoformat(last):
            raise ValueError(f"Unmapped GW {row['code']} {row['name']} at {cursor}; add crosswalk rule")
    layer['records'] = output
