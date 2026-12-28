"""Print the skill version, check a built document against it, or --bump the patch number."""
import argparse
from pathlib import Path
import re

SKILL = Path(__file__).resolve().parents[1] / 'SKILL.md'
NUMBER = r'((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))'
FIELD = re.compile(rf'^(  version: "){NUMBER}(")', re.M)
UNSTAMPED = '<meta name="generator" content="histo-pack">'
STAMP = re.compile(rf'<meta name="generator" content="(?:histo-pack|history-doc) {NUMBER}">')


def skill_version():
    match = FIELD.search(SKILL.read_text('utf-8-sig'))
    if not match:
        raise ValueError('SKILL.md needs metadata.version as "MAJOR.MINOR.PATCH"')
    return match[2]


def stamp(viewer):
    if viewer.count(UNSTAMPED) != 1:
        raise ValueError('Rebuild viewer with --build')
    return viewer.replace(UNSTAMPED, f'<meta name="generator" content="histo-pack {skill_version()}">')


def document_version(text):
    """Version in the document head, or None for documents built before versioning."""
    match = STAMP.search(text.partition('<title>')[0])
    return match[1] if match else None


def compare(document, skill):
    if document is None:
        return f'document: no version (built before 1.0.0), skill: {skill} - update available'
    old, new = (tuple(map(int, v.split('.'))) for v in (document, skill))
    state = ('up to date' if old == new else 'update available' if old < new
             else 'document is newer - get a newer skill, do not rebuild with this one')
    return f'document: {document}, skill: {skill} - {state}'


def bump():
    major, minor, patch = skill_version().split('.')
    new = f'{major}.{minor}.{int(patch) + 1}'
    text = SKILL.read_bytes().decode('utf-8')
    SKILL.write_bytes(FIELD.sub(rf'\g<1>{new}\g<3>', text, count=1).encode('utf-8'))
    return new


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('document', type=Path, nargs='?', help='built HTML document to check')
    group.add_argument('--bump', action='store_true', help='raise the patch number in SKILL.md')
    args = parser.parse_args()
    if args.bump:
        print(bump())
    elif args.document:
        print(compare(document_version(args.document.read_text('utf-8')), skill_version()))
    else:
        print(skill_version())
