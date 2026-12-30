# AGENTS.md

Instructions for agents that **develop** this repository. [SKILL.md](SKILL.md) is different: it ships with the skill and tells an agent how to *use* it to build study documents.

## Project

histo-pack is an agent skill that turns a history topic into one offline HTML file with a timeline, map, articles and, optionally, a textbook, battle maps and a test. The agent using the skill writes Markdown and JSON; Python tools validate it and insert it into a prebuilt viewer. See [README.md](README.md).

| Path | Contents |
|---|---|
| `src/` | Viewer source: plain JavaScript and CSS |
| `dist/viewer.html` | Built viewer, committed to the repository |
| `tools/` | Python 3.12 build, validation and packaging scripts, standard library only |
| `templates/` | Content guides and schema read by the agent using the skill |
| `examples/` | Example topics: `norman-conquest` (English), `cold-war` (Hungarian) |
| `atlas/` | Map data configuration |
| `tests/` | Python (`test_*.py`) and Node (`*.mjs`) tests |
| `demos/`, `scratch/` | Built examples and temporary files, ignored by git |

## Build and test

Set `PYTHONUTF8=1`. The map data is downloaded once with `python tools/prepare_atlas.py --download`.

```bash
python tools/bundle.py --build examples/norman-conquest demos/norman-conquest.html  # rebuild the viewer and this example
python tools/bundle.py examples/cold-war demos/cold-war.html                        # build the other example
python -m unittest discover -s tests
node --test tests/*.mjs
```

- After changing `src/`, `assets/` or `licenses/`, rebuild the viewer with `--build` and keep `dist/viewer.html` with the change. CI fails if it is out of date. Never edit it by hand.
- Source files import each other only with side-effect imports: `import "./file.js";`.
- A new file that the installed skill needs must be covered by `tools/package_skill.py`. The lightweight package must stay under 500 KB.
- The interface is English and Hungarian: give every new interface string both, as in `tr('Magyar', 'English')`.
- Run the tests before reporting a change as done. Say what you did not check, such as behaviour you did not try in a browser.

## Changelog

Update [CHANGELOG.md](CHANGELOG.md) with every change that users of the skill or of built documents would notice. Put entries under `## Unreleased` at the top until a version is chosen. Describe the effect in plain language, not the implementation. Internal changes such as refactoring and tests need no entry.

## Commits

- Commit only when the user asks. Never push, tag or release unless asked.
- After finishing a change, always suggest a commit message, whether or not you were asked to commit.
- Follow the existing style: a short sentence-case summary in the imperative, with a body only if the reason is not obvious.

## Versions

The version is `metadata.version` in [SKILL.md](SKILL.md) and follows [Semantic Versioning](https://semver.org/).

Suggest an update when changes warrant a release, and say which part to raise and why. Do not change the version until the user agrees.

- **Patch:** fixes and small corrections.
- **Minor:** new features or options that keep existing topic folders working.
- **Major:** changes that require existing topic folders to be edited.

To apply an agreed update:

1. For a patch, run `python tools/version.py --bump`. For minor or major, edit the number in `SKILL.md`.
2. Rename `## Unreleased` in the changelog to `## X.Y.Z`.

A release is made by pushing the tag `vX.Y.Z`. The workflow requires the tag, `SKILL.md` and the changelog heading to match.
