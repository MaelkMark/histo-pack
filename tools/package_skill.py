"""Package the shipped viewer. Use --lightweight for the example-free 500 KB ZIP."""
import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import os
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
LIGHTWEIGHT_LIMIT = 500_000
TOPIC_MARKER = '/*TOPIC*/{"lang":"hu","title":"Histo-pack"}'
TOPIC_PLACEHOLDER = '__HISTORY_DOC_TOPIC_JSON__'


def minify_viewer(viewer):
    npx = shutil.which('npx.cmd' if os.name == 'nt' else 'npx')
    if not npx:
        raise ValueError('The lightweight build needs Node.js and npx to run esbuild.')

    for tag, loader in (('style', 'css'), ('script', 'js')):
        opening, closing = f'<{tag}>', f'</{tag}>'
        before, _, rest = viewer.partition(opening)
        source, end, after = rest.partition(closing)
        if not end:
            raise ValueError(f'The shipped viewer is missing its inline {tag} block.')
        if loader == 'js':
            if source.count(TOPIC_MARKER) != 1 or TOPIC_PLACEHOLDER in source:
                raise ValueError('Expected exactly one topic marker in the shipped viewer.')
            source = source.replace(TOPIC_MARKER, TOPIC_PLACEHOLDER)
        result = subprocess.run(
            [npx, '--yes', 'esbuild@0.25.12', f'--loader={loader}', '--minify',
             '--charset=utf8', '--legal-comments=inline'],
            input=source, stdout=subprocess.PIPE, encoding='utf-8', check=True,
        ).stdout.strip()
        if loader == 'js':
            if result.count(TOPIC_PLACEHOLDER) != 1:
                raise ValueError('Minification did not preserve the topic placeholder.')
            result = result.replace(TOPIC_PLACEHOLDER, TOPIC_MARKER)
        viewer = before + opening + result + closing + after
    return viewer


def package(*, lightweight=False):
    files = ['SKILL.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'dist/viewer.html', 'atlas/source.json', 'templates/schema.json']
    files.extend(f'tools/{name}.py' for name in (
        'atlas_ids', 'bundle', 'campaign', 'dates', 'exam', 'fetch_images', 'make_atlas',
        'markup', 'prepare_atlas', 'scale', 'scenes', 'shot', 'validate', 'version', 'workbook'))
    patterns = ['licenses/*.txt', 'templates/*.md']
    if lightweight:
        files.extend(('tools/atlas_corrections.py', 'tools/edition.py', 'atlas/crosswalk.json'))
        patterns.append('atlas/central*.json')
    else:
        patterns.extend(f'examples/norman-conquest/**/*.{kind}' for kind in ('md', 'json', 'jpg', 'png'))
    for pattern in patterns:
        files.extend(p.relative_to(ROOT).as_posix() for p in ROOT.glob(pattern))
    if lightweight:
        package_lightweight(files)
        return
    archive = ROOT / 'dist/histo-pack.skill'
    with ZipFile(archive, 'w', compression=ZIP_DEFLATED) as out:
        for name in sorted(files):
            out.write(ROOT / name, 'histo-pack/' + name)
    shutil.copyfile(archive, archive.with_suffix('.zip'))
    print(f'{archive} and .zip ({len(files)} files, {archive.stat().st_size:,} bytes each)')


def package_lightweight(files):
    viewer = minify_viewer((ROOT / 'dist/viewer.html').read_text('utf-8'))
    archive = BytesIO()
    with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=9) as out:
        for name in sorted(files):
            path = ROOT / name
            data = path.read_bytes()
            if name == 'dist/viewer.html':
                data = viewer.encode('utf-8')
            elif name == 'SKILL.md':
                data = data.replace(
                    b' See [complete example](examples/norman-conquest/topic.json) (all options enabled).',
                    b' Use the content guides in [templates](templates/) to create a topic.',
                )
            elif name == 'templates/CAMPAIGNS.md':
                data = data.replace(b' Exact JSON shape: [Hastings](../examples/norman-conquest/campaigns/invasion.json).', b'')
            out.writestr('histo-pack/' + name, data)
    size = archive.tell()
    if size >= LIGHTWEIGHT_LIMIT:
        raise ValueError(f'Lightweight ZIP is {size:,} bytes; it must be below {LIGHTWEIGHT_LIMIT:,}.')
    output = ROOT / 'dist/histo-pack-lightweight.zip'
    output.write_bytes(archive.getbuffer())
    print(f'{output} ({len(files)} files, {size:,} bytes)')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lightweight', action='store_true', help='build only the compact ZIP')
    try:
        package(lightweight=parser.parse_args().lightweight)
    except (ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f'{error}\n')
