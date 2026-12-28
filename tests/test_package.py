"""The packages hold only what an installed skill needs."""
import ast
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from package_skill import package_files

# Imported only while preparing the Central European atlas, which is not packaged.
REPOSITORY_ONLY = {'atlas_corrections', 'atlas_ids', 'edition'}


class PackageTest(unittest.TestCase):
    def test_lightweight_is_full_without_example(self):
        full = package_files()
        self.assertEqual(package_files(lightweight=True),
                         [name for name in full if not name.startswith('examples/')])

    def test_atlas_data(self):
        self.assertEqual([n for n in package_files() if n.startswith('atlas/')], ['atlas/source.json'])

    def test_files_exist_once(self):
        files = package_files()
        self.assertEqual(len(files), len(set(files)))
        self.assertEqual([n for n in files if not (ROOT / n).is_file()], [])

    def test_tool_imports_are_packaged(self):
        local = {p.stem for p in (ROOT / 'tools').glob('*.py')}
        packaged = {Path(n).stem for n in package_files() if n.startswith('tools/')}
        self.assertFalse(packaged & REPOSITORY_ONLY)
        for name in packaged:
            tree = ast.parse((ROOT / f'tools/{name}.py').read_text('utf-8-sig'))
            imported = {n.module for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)}
            imported |= {a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
            allowed = packaged | (REPOSITORY_ONLY if name == 'prepare_atlas' else set())
            self.assertEqual(imported & local - allowed, set(), name)


if __name__ == '__main__':
    unittest.main()
