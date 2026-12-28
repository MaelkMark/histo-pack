"""Build the atlas of one topic from its map.json. Python 3.10+, standard library.

Borders from 1886 come from CShapes 2.0 (dated records). Earlier borders come from
historical-basemaps (one world map per reference year). Downloads are cached in .cache/.
"""
import argparse
from datetime import date, timedelta
import hashlib
import json
from pathlib import Path
import re
import sys
import unicodedata
from urllib.request import Request, urlopen

from dates import SHIFT, shift
from prepare_atlas import ATLAS, CACHE as CSHAPES, clip, read, rings as wkt_rings, source_file

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache'
COMMIT = '2bc211ee968eef5706857a171e68c199ae47c80f'
RAW = f'https://raw.githubusercontent.com/aourednik/historical-basemaps/{COMMIT}/geojson/'
SNAPSHOTS = [-3000, -2000, -1500, -1000, -700, -500, -400, -323, -300, -200, -100, -1,
             100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1279, 1300,
             1400, 1492, 1500, 1530, 1600, 1650, 1700, 1715, 1783, 1800, 1815, 1871,
             1872, 1873, 1878, 1879, 1880]
PALETTE = ['#506f84', '#527873', '#865d50', '#69794e', '#795865', '#806b55', '#606c4f',
           '#5b7467', '#785853', '#6b5b72', '#876b42', '#4f5b86', '#4f6a63', '#7a6a45']
UNNAMED = 'nevtelen-terulet'
ID = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')
FIELDS = {'first', 'last', 'initial', 'bounds', 'focus', 'countries', 'cities', 'dates', 'alliances'}


def slug(name):
    text = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-') or UNNAMED


def fail(message):
    raise ValueError('map.json: ' + message)


def day(value, years, field):
    try:
        if len(value.lstrip('-').split('-')) != 3:
            raise ValueError
        return date.fromisoformat(shift(value, years)).isoformat()
    except (ValueError, AttributeError, TypeError):
        fail(f'{field} must be a date like 1241-04-11 or -0044-03-15, not {value!r}')


def check(config):
    if not isinstance(config, dict) or set(config) - FIELDS:
        fail('use only these fields: ' + ', '.join(sorted(FIELDS)))
    for key in ('first', 'last', 'bounds'):
        if key not in config:
            fail(f'missing {key}')
    b = config['bounds']
    if not (isinstance(b, list) and len(b) == 4 and all(type(v) in (int, float) for v in b)
            and -180 <= b[0] < b[2] <= 180 and -85 <= b[1] < b[3] <= 85):
        fail('bounds must be [west, south, east, north] in degrees')
    for name, entry in config.get('countries', {}).items():
        for item in entry if isinstance(entry, list) else [entry]:
            if not (isinstance(item, dict) and ID.fullmatch(str(item.get('id', ''))) and item.get('name')):
                fail(f'countries["{name}"] needs an id (lowercase-with-hyphens) and a name')
            if 'color' in item and not re.fullmatch('#[0-9a-fA-F]{6}', item['color']):
                fail(f'countries["{name}"].color must look like #506f84')
    for key, place in config.get('cities', {}).items():
        if not (ID.fullmatch(key) and isinstance(place, dict) and place.get('name')
                and type(place.get('lon')) in (int, float) and type(place.get('lat')) in (int, float)):
            fail(f'cities["{key}"] needs name, lon and lat')


def snapshot_name(year):
    return f'world_bc{-year}.geojson' if year < 0 else f'world_{year}.geojson'


def snapshot_file(year, cache):
    path = cache / snapshot_name(year)
    if not path.is_file():
        print('Downloading', path.name, file=sys.stderr)
        with urlopen(Request(RAW + path.name, headers={'User-Agent': 'histo-pack'}), timeout=180) as response:
            data = response.read()
        json.loads(data)
        cache.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return path


def year_of(value):
    return int(re.match(r'-?\d+', value)[0])


def snapshot_rows(first, last, bounds, cache):
    """Yield (name, start, end, rings, year) for each reference map covering the period."""
    low, high = year_of(first), min(year_of(last), 1885)
    if low < SNAPSHOTS[0]:
        fail(f'border data starts in {-SNAPSHOTS[0]} BCE')
    begin = max(i for i, y in enumerate(SNAPSHOTS) if y <= low)
    chosen = [y for y in SNAPSHOTS[begin:] if y <= high]
    for i, year in enumerate(chosen):
        following = chosen[i + 1] if i + 1 < len(chosen) else None
        start = first if i == 0 else f'{year:05d}-01-01' if year < 0 else f'{year:04d}-01-01'
        data = read(snapshot_file(year, cache))
        for feature in data['features']:
            geometry = feature.get('geometry') or {}
            polygons = geometry.get('coordinates', [])
            if geometry.get('type') == 'Polygon':
                polygons = [polygons]
            paths = [p for polygon in polygons for ring in polygon
                     if (p := clip([tuple(pt[:2]) for pt in ring], bounds))]
            if paths:
                yield (feature['properties'].get('NAME') or '').strip(), start, following, paths, year


def cshapes_rows(first, last, bounds, cache):
    import csv
    csv.field_size_limit(100_000_000)
    source = read(ATLAS / 'source.json')
    path = source_file(source, cache, not cache.is_file())
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            start, end = row['gwsdate'], row['gwedate']
            if start > last or end < first:
                continue
            # Keep shared vertices: simplifying each country's ring independently opens seams.
            paths = list(wkt_rings(row['the_geom'], bounds))
            if paths:
                yield row['cntry_name'], max(start, first), min(end, last), paths


def identity(name, start, mapping, years):
    entry = mapping.get(name)
    if isinstance(entry, list):
        entry = next((item for item in entry
                      if ('from' not in item or shift(item['from'], years) <= start)
                      and ('to' not in item or start <= shift(item['to'], years))), None)
    if entry:
        return entry['id'], entry['name'], entry.get('color')
    return slug(name), None, None


def build(config, cache=CACHE, cshapes=None):
    check(config)
    raw_first, raw_last = config['first'], config['last']
    years = SHIFT if str(raw_first).startswith('-') else 0
    first, last = day(raw_first, years, 'first'), day(raw_last, years, 'last')
    initial = day(config.get('initial', raw_first), years, 'initial')
    if not first <= initial <= last:
        fail('use first <= initial <= last')
    if year_of(raw_last) > 2019:
        fail('border data ends in 2019')
    bounds = config['bounds']
    mapping = config.get('countries', {})
    groups, rings, ring_ids, names, colors, notes, seen = {}, [], {}, set(), {}, [], set()

    missing = set()

    def add(name, start, end, paths):
        key, title, color = identity(name, start, mapping, years) if name else (UNNAMED, None, '#4b4a43')
        names.add(name)
        if name and not title:
            missing.add(name)
        if color:
            colors[key] = color
        refs = []
        for path in paths:
            index = ring_ids.setdefault(tuple(path), len(ring_ids))
            if index == len(rings):
                rings.append(path)
            refs.append(index)
        row = groups.setdefault((key, start, end), dict(
            code='', name=name, start=start, end=end, first=start, last=end,
            id=key, hu=title or name or 'Megnevezés nélkül', en=title or name or 'Unnamed', rings=[]))
        row['rings'] += [i for i in refs if i not in row['rings']]

    sources = []
    if year_of(raw_first) < 1886:
        for name, start, following, paths, year in snapshot_rows(raw_first, raw_last, bounds, cache):
            begin = max(day(start, years, 'first'), first)
            if following is None:
                end = last if year_of(raw_last) <= 1885 else shift('1885-12-31', years)
            else:
                end = str(date.fromisoformat(shift(f'{following:05d}-01-01' if following < 0 else
                                                   f'{following:04d}-01-01', years)) - timedelta(days=1))
            add(name, begin, end, paths)
            if year not in seen:
                seen.add(year)
                label = f'{-year} BCE' if year < 0 else str(year)
                hu = f'Kr. e. {-year}' if year < 0 else str(year)
                notes.append([begin, end, f'A határok a(z) {hu}. évi állapotot mutatják, nem a kiválasztott napét.',
                              f'Borders show the state of {label}, not of the selected day.'])
        sources.append('historical-basemaps (A. Ourednik), GPL-3.0')
    if year_of(raw_last) >= 1886:
        modern = max(first, '1886-01-01')
        for name, start, end, paths in cshapes_rows(modern, last, bounds, cshapes or CSHAPES):
            add(name, start, end, paths)
        sources.append('CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0')
    records = sorted(groups.values(), key=lambda r: (r['id'], r['first']))
    if not records:
        fail('no border data inside these bounds and dates')

    ids = sorted({r['id'] for r in records})
    for key in ids:
        colors.setdefault(key, PALETTE[int(hashlib.sha1(key.encode()).hexdigest(), 16) % len(PALETTE)])
    focus = config.get('focus')
    if focus and focus not in ids:
        fail(f'focus "{focus}" is not a country id on this map. Ids: {", ".join(ids)}')
    places = {key: dict(x=p['lon'], y=p['lat'], hu=p['name'], en=p['name'], alt=p.get('alt', p['name']))
              for key, p in config.get('cities', {}).items()}
    titles = {day(k, years, 'dates'): [v, v] for k, v in config.get('dates', {}).items()}
    alliances = []
    for group in config.get('alliances', []):
        try:
            if unknown := set(group['members']) - set(ids):
                fail(f'alliance members not on the map: {", ".join(sorted(unknown))}')
            labels = group.get('labels', {})
            if not isinstance(labels, dict) or set(labels) - set(group['members']) or any(
                    not isinstance(values, list) or not values or
                    not all(isinstance(value, str) and value.strip() for value in values)
                    for values in labels.values()):
                fail('alliance labels must map member IDs to nonempty lists of hover labels')
            until = day(group['to'], years, 'alliances.to')
            alliances.append({'hu': group['name'], 'en': group['name'], 'color': group['color'],
                              'from': day(group['from'], years, 'alliances.from'), 'untilMonth': until[:7],
                              'members': group['members'], 'labels': labels, 'sources': []})
        except (KeyError, TypeError):
            fail('each alliance needs name, color, from, to and members')

    license_url = ('https://github.com/aourednik/historical-basemaps/blob/master/LICENSE'
                   if year_of(raw_first) < 1886 else 'https://creativecommons.org/licenses/by-nc-sa/4.0/')
    west, south, east, north = bounds
    return dict(
        generic=True, edition='topic', yearShift=years, first=first, last=last, initial=initial,
        bounds=bounds, records=records, rings=rings,
        source=dict(name=' · '.join(sources), license=license_url,
                    url='https://github.com/aourednik/historical-basemaps' if year_of(raw_first) < 1886
                    else 'https://icr.ethz.ch/data/cshapes/'),
        style=dict(focus=focus, countries=colors, alliances=alliances),
        places=places, defaultPlaces=list(places), defaultFocus=[(west + east) / 2, (south + north) / 2, 1],
        dates=sorted(titles), dateTitles=titles, notes=notes, borderIssues=[], links=[], regionPaths={},
        presets=[] if first == last or years else [dict(hu='Időszak eleje és vége', en='Start and end', a=first, b=last)],
        missingNames=sorted(missing), datasetNames=sorted(n for n in names if n))


def load_map(folder, cache=CACHE):
    return build(read(Path(folder) / 'map.json'), cache)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, help='Topic folder containing map.json')
    parser.add_argument('--list', action='store_true', help='Print dataset country names and their current ids')
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    layer = load_map(args.folder)
    if args.list:
        found = {(r['name'], r['id'], r['hu']) for r in layer['records'] if r['name']}
        for name, key, title in sorted(found):
            print(f'{name}  ->  id: {key}, label: {title}')
    else:
        print(len(layer['records']), 'dated records;', len(layer['rings']), 'rings;',
              len(json.dumps(layer)) // 1024, 'kB')
