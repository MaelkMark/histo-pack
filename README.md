# histo-pack

An agent skill that turns a history topic into **one HTML file that works offline**: an interactive timeline, a historical map, people, key terms, and optionally a textbook with quizzes, battle overlays and a timed test.

The agent writes only the content (Markdown and JSON). A prebuilt viewer and Python tools check it and assemble the document.

![The timeline, map and article view](docs/screenshot.png)

**Try it:** open an example in your browser from the [demo page](https://maelkmark.github.io/histo-pack/), or download it to use offline:

- [Norman Conquest](https://maelkmark.github.io/histo-pack/norman-conquest) (English) · [download](https://github.com/MaelkMark/histo-pack/releases/latest/download/norman-conquest.html)
- [Cold War](https://maelkmark.github.io/histo-pack/cold-war) (Hungarian, comprehensive, about 11 MB) · [download](https://github.com/MaelkMark/histo-pack/releases/latest/download/cold-war.html)

## What you get

- Timeline with categories, period bands and life spans
- Map with historical borders, a date slider and playable battle overlays
- Linked articles about events, people, terms and countries, with search
- Textbook with figures, tables, quizzes, "Remember" boxes and a study mode
- Test with twelve task types, automatic scoring and a retry round
- English or Hungarian interface; the content can be in another language

## Install

Download the latest release of histo-pack from the [Releases page](https://github.com/MaelkMark/histo-pack/releases/latest). Choose the appropriate file for your agent.

You can use the skill with Claude for free, ChatGPT requires a paid subscription. It doesn't work with Gemini for whatever reason.
The skill can also be used with any other agents that support skill files, by uploading or unpacking the downloaded package.

### Claude

1. Open Claude and navigate to Plugins
2. Click the "Add" button and select "Upload Plugin".
3. Choose the downloaded `histo-pack.skill` file and confirm.

Claude can't fetch the map data automatically, so you need to download it manually and send it to Claude. It will tell you when it needs the map data and how you can download it.

### ChatGPT (paid)

1. Open ChatGPT and navigate to the Plugins section.
2. Go to the "Skills" tab.
3. Click the "Add" button and select "Upload from your computer".
4. Choose the downloaded `histo-pack.skill` file and confirm.

### Claude Code

Install the latest release into your skills folder.

Windows PowerShell:

```powershell
iwr https://github.com/MaelkMark/histo-pack/releases/latest/download/histo-pack.zip -OutFile histo-pack.zip
Expand-Archive histo-pack.zip "$HOME\.claude\skills"
```

macOS, Linux or Git Bash:

```bash
curl -LO https://github.com/MaelkMark/histo-pack/releases/latest/download/histo-pack.zip
unzip histo-pack.zip -d ~/.claude/skills
```

To update, delete the `histo-pack` folder in the skills folder first, then install again.


### Other agents

Download the skill package from the Releases page and upload or unpack it where your agent reads skills. For tools with a 500 KB upload limit, use `histo-pack-lightweight.zip`, which leaves out the example.

## Requirements

Python 3.12, no extra packages. Internet access while building, for research and the first download of map data. Chrome or Edge for automatic screenshots. The finished document needs only a browser.

## Use

Ask your agent, for example:

> Use histo-pack to make a study document about the French Revolution, with a textbook and a test.

It asks what it needs to know (or takes the defaults), writes the content, checks it and builds the file. You can add a textbook, battle maps or a test later.

To build the example yourself:

```bash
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
