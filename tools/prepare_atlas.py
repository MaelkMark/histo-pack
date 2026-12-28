"""Build a dated, offline CShapes inspection layer. Python 3.10+, standard library."""
import argparse
import csv
from datetime import date
import hashlib
import json
from pathlib import Path
import re
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'atlas'
CACHE = ROOT / '.review' / 'CShapes-2.0.csv'


def read(path):
    return json.loads(path.read_text('utf-8-sig'))


def source_file(source, path, download):
    if download:
        with urlopen(source['url'], timeout=120) as response:
            data = response.read()
    else:
        data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != source['sha256']:
        raise ValueError('CShapes digest mismatch: review the release before updating the pin')
    if download:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return path


def clip(ring, bounds):
    """Clip closed rings for SVG even-odd fill only, not for area calculations."""
    for axis, edge, sign in ((0,bounds[0],1), (1,bounds[1],1),
                             (0,bounds[2],-1), (1,bounds[3],-1)):
        if not ring:
            return []
        result = []
        prev = ring[-1]
        for point in ring:
            inside = (point[axis]-edge)*sign >= 0
            if inside != ((prev[axis]-edge)*sign >= 0):
                t = (edge-prev[axis])/(point[axis]-prev[axis])
                other = prev[1-axis]+t*(point[1-axis]-prev[1-axis])
                result.append((other,edge) if axis else (edge,other))
            if inside:
                result.append(point)
            prev = point
        ring = result
    points = [(round(x,6),round(y,6)) for x,y in ring]
    if len(set(points)) < 3:
        return []
    if points[0] != points[-1]:
        points.append(points[0])
    return points


def rings(wkt, bounds):
    if not wkt.startswith(('SRID=4326;POLYGON (','SRID=4326;MULTIPOLYGON (')):
        raise ValueError('Expected CShapes WGS84 polygon')
    for raw in re.findall(r'\(([^()]+)\)', wkt):
        points = [tuple(map(float,p.split())) for p in raw.split(',')]
        if len(points)<4 or points[0]!=points[-1]:
            raise ValueError('Unclosed source ring')
        xs,ys = zip(*points)
        if max(xs)<bounds[0] or min(xs)>bounds[2] or max(ys)<bounds[1] or min(ys)>bounds[3]:
            continue
        clipped = clip(points,bounds)
        if clipped:
            yield clipped


def extract(path, config):
    first,last = config['first'],config['last']
    if not date.fromisoformat(first) <= date.fromisoformat(config['initial']) <= date.fromisoformat(last):
        raise ValueError('Initial date outside atlas range')
    west,south,east,north = config['bounds']
    if not -180 <= west < east <= 180 or not -90 <= south < north <= 90:
        raise ValueError('Expected west, south, east, north')
    csv.field_size_limit(100_000_000)
    shapes,records = {},[]
    with path.open(encoding='utf-8-sig',newline='') as stream:
        for row in csv.DictReader(stream):
            start,end = row['gwsdate'],row['gwedate']
            if start>last or end<first:
                continue
            if date.fromisoformat(start)>date.fromisoformat(end):
                raise ValueError('Reversed interval')
            paths = list(rings(row['the_geom'],config['bounds']))
            if not paths:
                continue
            refs = [shapes.setdefault(tuple(path),len(shapes)) for path in paths]
            records.append(dict(code=row['gwcode'],name=row['cntry_name'],
                                start=start,end=end,rings=refs))
    if not records:
        raise ValueError('No CShapes coverage for requested area and dates')
    return dict(**config,records=records,rings=list(shapes))


def prepare(config, cache=CACHE, download=False, edition=None, north=None):
    source = read(ATLAS/'source.json')
    scope = read(config)
    if north is not None:
        scope['bounds'][3]=north
    layer = extract(source_file(source,cache,download),scope)
    from atlas_ids import identify
    identify(layer,read(config.parent/'crosswalk.json'))
    layer['source'] = source
    notes = config.with_name(config.stem+'-notes.json')
    if notes.exists():
        layer.update(read(notes))
    corrections = config.with_name(config.stem+'-corrections.json')
    if corrections.exists():
        from atlas_corrections import adjust
        adjust(layer,read(corrections))
    style = config.with_name(config.stem+'-style.json')
    if style.exists():
        layer['style'] = read(style)
        for group in layer['style']['alliances']:
            layer.setdefault('links',[]).extend(group['sources'])
    if edition:
        from edition import load_edition
        load_edition(layer,edition)
    return layer


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config',type=Path,default=ATLAS/'central.json')
    parser.add_argument('--cache',type=Path,default=CACHE)
    parser.add_argument('--download',action='store_true',help='Fetch and verify the pinned ETH CSV')
    parser.add_argument('--output',type=Path,default=ROOT/'.review/atlas.json')
    parser.add_argument('--edition',type=Path,help='Reviewed regional patch manifest')
    parser.add_argument('--north',type=float,help='Northern latitude for extended coverage')
    args = parser.parse_args()
    layer = prepare(args.config,args.cache,args.download,args.edition,args.north)
    args.output.parent.mkdir(exist_ok=True,parents=True)
    args.output.write_text(json.dumps(layer,ensure_ascii=False,separators=(',',':')),'utf8')
    print(len(layer['records']),'dated records;',len(layer['rings']),'distinct rings')
