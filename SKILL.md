---
name: histo-pack
description: Create, extend, or update the framework of a single-file offline history study document with a regional atlas, timeline, people, terms, optional textbook, battle overlays and a practice exam.
metadata:
  version: "1.1.0"
---

## Version

This skill's version is `metadata.version` in the header of this file (`python tools/version.py` prints it). It follows [Semantic Versioning 2.0.0](https://semver.org/). The bundler stamps it near the top of every document it builds: `<meta name="generator" content="histo-pack MAJOR.MINOR.PATCH">` (documents built before 1.1.0 say `history-doc`, the old name). Never edit either number by hand.

When the user gives you an existing document, run `python tools/version.py DOCUMENT.html`, or without Python compare the two numbers yourself, part by part as integers (1.0.10 is newer than 1.0.9):

- **Same version:** no framework update is needed.
- **Document older, or no version stamp** (built before 1.0.0): tell the user both versions and offer the framework update below. A different MAJOR number means the topic files may need changes too. Do not update without the user's agreement.
- **Document newer:** your copy of the skill is outdated. Say so and ask for the newer package; do not rebuild with the older one.

State the skill version when you deliver a document.

## Agree on scope before writing

Respond and write in the requested language, otherwise the user's language (English if unknown). Keep lang set to the requested document language, including French (fr). For other languages than Hungarian and English, offer English controls by default or Hungarian via uiLang. Never change the prose, glossary or map label language to match a fallback interface. Read existing topic preferences first. Ask for a missing topic. Adapt this short offer to the user's language, skipping settled choices and proposing concrete region and period:

“I'll make a timeline, map and atlas, people and glossary for [scope]. I suggest a comprehensive textbook with illustrations and quizzes. Battle overlays and a timed test are optional and take additional research. You can add any of these later. I suggest medium-length, clear, neutral explanations of causes and consequences. You can adjust length, depth, style, tone, visuals, quiz count or exam difficulty. Say ‘use defaults’ or just describe the changes.”

Wait for the answer unless already authorized to use defaults or the choices are complete. Fill remaining gaps after one reply. Offer short/medium/long, overview/standard/advanced, narrative/revision, neutral/conversational, basic/intermediate/advanced exam. For a requested book or test mention its proposed counts and formats below, not a questionnaire.

Save resolved values in TOPIC/preferences.json (example defaults; replace scope and language):
```json
{"topic":"…","period":"…","region":"…","lang":"en","length":"medium","depth":"standard","descriptions":{"length":"medium","depth":"standard","style":"narrative","tone":"neutral"},"textbook":{"include":true,"scope":"whole topic","length":"comprehensive","depth":"advanced","difficulty":"secondary school","style":"narrative","tone":"neutral","quizzesPerChapter":3,"quizTypes":["single","match","order"],"figuresPerChapter":1,"mapsPerChapter":1},"battleMaps":false,"test":{"include":false,"difficulty":"intermediate","scope":"whole topic","questions":11,"types":["single","multiple","boolean","match","order","group","chain","gap","source","figure","map","input"]}}
```
For extensions ask only about the addition. Preserve IDs, files, answers and existing prose. Merge new keys without overwriting credits or embeds. If existing coverage cannot support the request, ask before revising it. Compare changes before rebuilding.

## Update the framework of an existing document

For a framework-only update, skip the authoring questions and do not rewrite content. Use the latest histo-pack package available to you, including its shipped viewer and matching tools. Keep the original export and use the original editable topic folder, including its preferences, assets and prepared atlas. If the original build used a separate prepared atlas, reuse that same file with `--atlas`. Do not regenerate the atlas just to update the viewer.

From the skill directory, run `python tools/validate.py TOPIC` and `python tools/bundle.py TOPIC history-updated.html`. If using a separate atlas, instead run `python tools/bundle.py TOPIC history-updated.html --atlas PATH`; the bundler validates the topic with the supplied atlas. Use a new output path and do not pass `--build`. A legacy single `role` per person still builds; splitting it into `roles` and `groups` is a content change, so offer it rather than doing it silently. If validation rejects legacy content, report the exact errors and propose the smallest compatibility changes; ask before modifying the topic. If you have only the exported HTML, ask for the editable topic and assets: the tools do not support upgrading the HTML directly or recovering the complete source folder from it.

Run `python tools/version.py history-updated.html` to confirm the new version. Open the new file offline in Chrome. Check that the existing tabs, representative links, map scenes and included textbook or exam still work. Deliver the new HTML separately; do not promise that browser-local state such as an in-progress exam will transfer to a different file.

## Produce content only

Never change the framework, viewer, validation rules or tools unless explicitly asked. No HTML or scripts. Use a writable copy of this skill directory for commands and atlas downloads. Keep editable topics outside the installed skill. If Python, network access for uncached data, or file export is unavailable, state what cannot run and return the editable content rather than claiming a build. Event body minimum after the lead: short 2, medium 4, long 6 (descriptions.length). See [complete example](examples/norman-conquest/topic.json) (all options enabled).

1. Follow [writing](templates/WRITING.md) and [format](templates/FORMAT.md). Research first. Without web access mark unchecked articles with source ID `unverified` (“Not source-checked”); never invent citations. Use the book as narrative authority, otherwise events.
2. Translate every dataset label into the document language, and give every event relevant places or an explicit camera focus (use zoom 1 for a deliberate overview). Always build a [topic atlas](templates/MAP.md) and [scenes](templates/SCENES.md). Assign active and related countries explicitly in each scene; a venue alone never qualifies. Only add [campaigns](templates/CAMPAIGNS.md) when requested.
3. For [textbook](templates/WORKBOOK.md) and [exam](templates/TEST.md) use the agreed coverage. Unless the exam is basic (easy), prefer short typed input for unambiguous years, names and terms; most tasks should still be option-based. Omit absent parts entirely. Check every answer against visible text.
   For every person give `roles` (full role `name`, a `short` label of about 20 characters for the list card when the name is longer, and `period` as separate fields) and the hidden filter `groups` (generic, without country or years), as described in [format](templates/FORMAT.md).
4. **Link every article, not just the textbook.** Follow the [linking pass](templates/WRITING.md#linking-pass) before bundling. In each event, person, term and textbook section, explicitly link the first meaningful mention of every other covered event, person, term and country. Once all events, people and terms are drafted, create missing entries for important events, people, concepts and historical states, then recheck the links in all newly written entries. Bold is not a link. Reuse IDs even when the wording differs.
5. Run these commands (replace TOPIC and output paths; on Windows use a working Python 3.12 executable and UTF-8 output):
```
python tools/make_atlas.py TOPIC --list
python tools/validate.py TOPIC
python tools/bundle.py TOPIC history.html
python tools/shot.py history.html shots --tabs events people terms textbook
```
Omit absent tabs. Use the shipped viewer, not --build. Fix content errors and repeat. Validation catches broken targets, not omitted links. Review every new article against the entity list and inspect the destinations, including country cards, with study mode on and off. Inspect offline in Chrome: accents, links, map dates and extent, overlays, quiz feedback, exam choices, submit and review. Storage and reload warnings depend on browser settings. Deliver HTML plus editable topic, source and licence notes, checks and unresolved gaps. Never claim checks you didn't run.
