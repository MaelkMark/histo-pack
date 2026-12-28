"""Screenshot tabs of a finished document with an installed Chrome or Edge.

python tools/shot.py out.html shots/ [--tabs events people terms textbook] [--id muhi]
"""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlencode

TABS = ['events', 'people', 'terms', 'textbook', 'test']


def browser():
    for root in ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'):
        for tail in (r'Google\Chrome\Application\chrome.exe', r'Microsoft\Edge\Application\msedge.exe'):
            path = Path(os.environ.get(root, '')) / tail
            if root in os.environ and path.is_file():
                return str(path)
    return shutil.which('chrome') or shutil.which('chromium') or shutil.which('msedge')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('document', type=Path)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--tabs', nargs='+', default=['events'], choices=TABS)
    parser.add_argument('--id', help='Open this record on the (single) chosen tab')
    args = parser.parse_args()
    exe = browser()
    if not exe or not args.document.is_file():
        print('Chrome/Edge or the document was not found.', file=sys.stderr)
        return 1
    args.folder.mkdir(parents=True, exist_ok=True)
    for tab in args.tabs:
        fragment = urlencode({'tab': tab, **({'id': args.id} if args.id else {})})
        shot = (args.folder / f'{tab}.png').resolve()
        shot.unlink(missing_ok=True)
        for extra in ([], ['--no-sandbox']):  # the second try is for sandboxed agent shells
            with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
                try:
                    subprocess.run([exe, '--headless=new', '--disable-gpu', '--hide-scrollbars', *extra,
                                    f'--user-data-dir={profile}', '--window-size=1440,900',
                                    '--virtual-time-budget=4000', f'--screenshot={shot}',
                                    args.document.resolve().as_uri() + '#' + fragment],
                                   capture_output=True, timeout=60)
                except subprocess.TimeoutExpired:
                    pass
            if shot.is_file():
                break
        if not shot.is_file():
            print('The browser did not produce a screenshot; open the document by hand.', file=sys.stderr)
            return 1
        print(shot)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
