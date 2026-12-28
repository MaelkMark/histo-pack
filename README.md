# histo-pack

An agent skill that turns a history topic into **one HTML file that works offline**: an interactive timeline, a historical map, people, key terms, and optionally a textbook with quizzes, battle overlays and a timed test.

The agent writes only the content (Markdown and JSON). A prebuilt viewer and Python tools check it and assemble the document.

![The timeline, map and article view](docs/screenshot.png)

**Try it:** download [the example document](demos/norman-conquest.html) and open it in Chrome.

## What you get

- Timeline with categories, period bands and life spans
- Map with historical borders, a date slider and playable battle overlays
- Linked articles about events, people, terms and countries, with search
- Textbook with figures, tables, quizzes, "Remember" boxes and a study mode
- Test with twelve task types, automatic scoring and a retry round
- English or Hungarian interface; the content can be in another language

## Install

**Claude Code**

```
git clone https://github.com/MaelkMark/histo-pack ~/.claude/skills/histo-pack
```

**Other agents:** download the skill package from the Releases page and upload or unpack it where your agent reads skills. For tools with a 500 KB upload limit, use `histo-pack-lightweight.zip`, which leaves out the example.

**Requirements:** Python 3.12, no extra packages. Internet access while building, for research and the first download of map data. Chrome or Edge for automatic screenshots. The finished document needs only a browser.

## Use

Ask your agent, for example:

> Use histo-pack to make a study document about the French Revolution, with a textbook and a test.

It asks what it needs to know (or takes the defaults), writes the content, checks it and builds the file. You can add a textbook, battle maps or a test later.

To build the example yourself:

```
python tools/validate.py examples/norman-conquest
python tools/bundle.py examples/norman-conquest norman-conquest.html
```

## Limits

- **Check the facts.** An AI writes the content. Sources are listed in each article; unchecked ones are marked.
- **Borders are approximate.** Before 1886 the map shows snapshots of certain years. Maps end at 2019.
- Designed for desktop Chrome; there is a phone layout.
- The test is for self-study: it cannot stop anyone from cheating.

## License

Code, templates and example text: [MIT](LICENSE). **Map data has its own terms, some of them non-commercial.** See [third-party notices](THIRD_PARTY_NOTICES.md) before using a document commercially.
