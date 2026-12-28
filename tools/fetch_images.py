"""Find freely licensed pictures on Wikimedia Commons and add them to a topic.

search "query"                  list files that may be used
article "Wikipedia title"       list the usable pictures of an article (--lang hu)
get TOPIC "File:Name" photo-id  save images/photo-id.* and register the credit in sources.json
"""
import argparse
import html
import json
from pathlib import Path
import re
import sys
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

API = 'https://commons.wikimedia.org/w/api.php'
AGENT = {'User-Agent': 'histo-pack/1.0 (offline school history summaries)'}
FREE = re.compile(r'(public domain|pd\b.*|cc0.*|no restrictions|cc[ -]by([ -]sa)?([ -]\d\.\d.*)?)', re.I)
EXTENSION = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}
INTERFACE = re.compile(r'icon|logo| pog\.|ambox|question book|wiki letter|:symbol ', re.I)


def download(url):
    with urlopen(Request(url, headers=AGENT), timeout=90) as response:
        return response.read()


def query(width, api=API, **params):
    params.update(action='query', format='json', prop='imageinfo', iiurlwidth=width,
                  iiprop='url|mime|extmetadata')
    for wait in (0, 5, 15):
        time.sleep(wait)
        result = json.loads(download(api + '?' + urlencode(params)))
        if 'error' not in result:
            return sorted(result.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0))
    raise ValueError('Commons: ' + result['error'].get('info', 'request failed'))


def plain(value):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', str(value))).split())[:120]


def details(page):
    info = (page.get('imageinfo') or [{}])[0]
    meta = info.get('extmetadata', {})
    field = lambda key: plain(meta.get(key, {}).get('value', ''))
    licence = field('LicenseShortName')
    return dict(name=page['title'], licence=licence, free=bool(FREE.fullmatch(licence)),
                artist=field('Artist') or 'unknown author', about=field('ImageDescription'),
                page=info.get('descriptionurl'), thumb=info.get('thumburl') or info.get('url'))


def save(topic, name, key, width):
    if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', key):
        raise ValueError('Use an id of lowercase letters, digits and hyphens.')
    title = name if name.startswith('File:') else 'File:' + name
    pages = query(width, titles=title)
    if not pages or 'imageinfo' not in pages[0]:
        raise ValueError(f'No such file on Wikimedia Commons: {title}')
    found = details(pages[0])
    if not found['free']:
        raise ValueError(f'Not freely licensed ({found["licence"] or "no licence stated"}). Choose another file.')
    data = download(found['thumb'])
    kind = next((mime for mime, magic in (('image/jpeg', b'\xff\xd8\xff'), ('image/png', b'\x89PNG'),
                                          ('image/webp', b'RIFF')) if data.startswith(magic)), None)
    if not kind:
        raise ValueError('This file type cannot be embedded. Choose a JPEG, PNG, WebP or SVG file.')
    image = f'images/{key}.{EXTENSION[kind]}'
    (topic / 'images').mkdir(parents=True, exist_ok=True)
    (topic / image).write_bytes(data)
    register = topic / 'sources.json'
    sources = json.loads(register.read_text('utf-8-sig')) if register.is_file() else {}
    sources[key] = dict(title=f'{title[5:]} · {found["artist"]} · {found["licence"]} · Wikimedia Commons',
                        url=found['page'])
    register.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    print(f'Saved {image} ({len(data) // 1024} kB)')
    print(f'Use "image": "{image}", "source": "{key}" (portraits: "portrait" and "portraitSource").')
    print('Description on Commons:', found['about'] or '(none)')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    search = commands.add_parser('search')
    search.add_argument('query')
    article = commands.add_parser('article')
    article.add_argument('title', help='Exact title of a Wikipedia article')
    article.add_argument('--lang', default='en', choices=('en', 'hu', 'de', 'fr'))
    get = commands.add_parser('get')
    get.add_argument('topic', type=Path)
    get.add_argument('name')
    get.add_argument('id')
    get.add_argument('--width', type=int, default=960, choices=(330, 500, 960, 1280))
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    try:
        if args.command == 'get':
            save(args.topic, args.name, args.id, args.width)
        else:
            if args.command == 'article':
                pages = query(330, api=f'https://{args.lang}.wikipedia.org/w/api.php', generator='images',
                              titles=args.title, gimlimit=50)
            else:
                pages = query(330, generator='search', gsrsearch=args.query, gsrnamespace=6, gsrlimit=15)
            found = [d for d in map(details, pages) if d['free'] and not INTERFACE.search(d['name'])]
            for d in found:
                print(f'File:{d["name"].split(":", 1)[1]}  [{d["licence"]}] {d["artist"]}\n    {d["about"]}')
            if not found:
                print('No freely licensed file found. Try other words or an article title.')
    except (ValueError, OSError) as error:
        print('Error:', error, file=sys.stderr)
        raise SystemExit(1)
