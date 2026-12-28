from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import version


class VersionTest(unittest.TestCase):
    def test_stamp_round_trip(self):
        page = version.stamp(version.UNSTAMPED + '<title>x</title>')
        self.assertEqual(version.document_version(page), version.skill_version())
        self.assertIsNone(version.document_version(version.UNSTAMPED + '<title>x</title>' + page))
        with self.assertRaises(ValueError):
            version.stamp('<title>old viewer</title>')

    def test_compare_is_numeric(self):
        for document, expected in ((None, 'update available'), ('1.0.9', 'update available'),
                                   ('1.0.10', 'up to date'), ('1.1.0', 'document is newer')):
            self.assertIn(expected, version.compare(document, '1.0.10'))

    def test_bump_changes_only_patch(self):
        with tempfile.TemporaryDirectory() as tmp:
            skill = Path(tmp) / 'SKILL.md'
            before = b'---\r\nmetadata:\r\n  version: "1.2.9"\r\n---\r\n\xc3\xa9\r\n'
            skill.write_bytes(before)
            with patch.object(version, 'SKILL', skill):
                self.assertEqual(version.bump(), '1.2.10')
            self.assertEqual(skill.read_bytes(), before.replace(b'1.2.9', b'1.2.10'))


if __name__ == '__main__':
    unittest.main()
