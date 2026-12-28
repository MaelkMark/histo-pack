"""Build the reusable viewer (--build), then inject a topic into a standalone copy."""
import argparse
from validate import load
from version import UNSTAMPED, stamp
import base64
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
VIEWER = ROOT / 'dist/viewer.html'


def modules(entry):
    """Dependency-first, side-effect-only relative imports in a shared closure."""
    seen, active, result = set(), set(), []

    def visit(path):
        path = path.resolve()
        if path in active or not path.is_relative_to(SRC):
            raise ValueError(f'Circular or outside source tree: {path}')
        if path in seen:
            return
        active.add(path)
        lines = []
        for n, line in enumerate(path.read_text('utf-8-sig').splitlines(), 1):
            match = re.fullmatch(r"""import ['"](\./[\w/.-]+\.js)['"];""", line)
            if match:
                visit(path.parent / match[1])
            elif re.match(r'\s*(import|export)\b', line):
                raise ValueError(f'{path}:{n}: use import "./file.js";')
            else:
                lines.append(line)
        result.extend(lines)
        active.remove(path)
        seen.add(path)

    visit(entry)
    return '\n'.join(result)


def build():
    css = '\n'.join((SRC / name).read_text('utf-8-sig') for name in ('fonts.css', 'theme.css', 'content.css', 'timeline.css', 'atlas.css', 'map.css', 'scenes.css', 'campaign.css', 'reader.css', 'exam.css', 'phone.css'))
    def font(match):
        data = (ROOT / 'assets/fonts' / match[1]).read_bytes()
        return 'url(data:font/woff2;base64,' + base64.b64encode(data).decode() + ')'
    css = re.sub(r'url\(([\w.-]+\.woff2)\)', font, css)
    notices = '\n'.join(p.read_text('utf8') for p in sorted((ROOT/'licenses').glob('*.txt')))
    js = modules(SRC / 'main.js')
    VIEWER.parent.mkdir(exist_ok=True)
    VIEWER.write_text(f"""<!doctype html><html lang="hu"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:">
{UNSTAMPED}
<title>Histo-pack</title><style>{css}</style>
<body><main id="viewer"></main><template id="licenses">{html.escape(notices)}</template>
<script>(()=>{{'use strict';
const topic = /*TOPIC*/{{"lang":"hu","title":"Histo-pack"}};
{js}
}})();</script></body></html>""", 'utf8')


def bundle(folder, output, *, memory_demo=False, atlas=None):
    data, errors = load(folder,memory_demo=memory_demo,atlas=atlas if atlas and 'places' in atlas else None)
    if errors:
        print(json.dumps(errors,indent=2))
        raise SystemExit(1)
    if data.get('needsAtlas') and not (atlas or data.get('atlas') or {}).get('edition'):
        raise ValueError('Workbook maps require map.json or --atlas with scene support')
    if atlas is not None:
        data['atlas'] = atlas
    payload = json.dumps(data, ensure_ascii=True, separators=(',',':')).replace('<', r'\u003c')
    viewer = VIEWER.read_text('utf8')
    marker = '/*TOPIC*/{"lang":"hu","title":"Histo-pack"}'
    if viewer.count(marker) != 1:
        raise ValueError('Rebuild viewer with --build')
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_text(stamp(viewer).replace(marker, payload), 'utf8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--build', action='store_true')
    parser.add_argument('folder', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--atlas', type=Path, help='Trusted output of prepare_atlas.py')
    args = parser.parse_args()
    if args.build:
        build()
    if not args.atlas and not (args.folder/'map.json').is_file():
        parser.error('every document needs a map: add map.json to the topic folder (templates/MAP.md)')
    bundle(args.folder, args.output, atlas=json.loads(args.atlas.read_text('utf8')) if args.atlas else None)
