# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## Unreleased

### Textbook

- The Textbook tab now follows your reading within a section: the map shows the last event mentioned above a faint reading line near the top of the text, and that mention is highlighted. Within a paragraph, mentions from the years of the section's event take priority over looks back or ahead.
- A textbook paragraph can now name the event it is about (`{event:id}`). The map and the date line show it while you read that paragraph. The Cold War and Norman Conquest examples use it.
- Opening an event from the timeline no longer pauses following; dragging or zooming it still does.
- A new Compact timeline switch, on by default. Turn it off to see event labels on the timeline, as on the Timeline tab; the zoom, position and height stay the same.
- Resume sync and following the text no longer reset the zoom of the timeline. The highlighted period is centred, and the timeline zooms out only if the period does not fit.
- Fixed: fill-in quizzes needed Enter to be pressed twice, and the result of a checked answer disappeared when you left the field.

### Timeline

- The Textbook timeline now has a date line, and selects the event you are reading about, or the one open in the sidebar.
- The date line is now drawn above the grid lines on both timelines.
- A new Date line switch on the Timeline tab, on by default. Turn it off to hide the vertical line that marks the date of the map.
- The All option in the Categories and Countries filters now toggles: it hides everything when all options are already checked, and checks all of them otherwise.
- Life spans is now at the top of the combined Filters menu shown in narrow windows.

### Map

- Playing a battle map from its overview now goes to the first step at once.
- Pressing play with the date slider at its very end now starts the playback over at once.

## 1.3.0

- The play button now tours the events: the date glides to each one and pauses on it, with its name on the map and its article open. It no longer stops at border changes or event end dates. The speed setting sets the length of the pause.
- Space plays and pauses the map.
- A vertical line on the Timeline tab shows the date of the map and follows the date slider. The timeline scrolls to keep the line in view.
- A battle map appears only for the event selected on the timeline; moving the date slider no longer brings one up or narrows the slider to a campaign.
- Choosing the campaign range next to the date slider also turns a hidden battle map back on.

## 1.2.0

- The territory loss overlay works with any map: a scene names a country and an earlier date (`"losses": {"country": "germany", "since": "1914-01-01"}`). The validator now rejects `"losses": true` on maps built from `map.json`, where it had no effect.
- The scene and linking guides no longer depend on particular example topics.
- The sample data in the map, test and format guides is in English.
- Special map layers, such as lost territory and routes, are listed at the top of the legend.
- Countries are no longer colored gray automatically; gray is kept for unclassified and unnamed land.
- The lightweight package no longer contains the Central European atlas files, and neither package includes the unused `atlas_ids.py`.

## 1.1.1

- Timeline month and day labels use numeric English dates in the English interface.

## 1.1.0

First public release, as **histo-pack** (previously `history-doc`).

- English is the default when the language of a request is unclear.
- Battle map dates follow the English date format in the English interface.
- The screenshot tool can capture the Test tab.
- New English example: the Norman Conquest.
- Documents built under the old name are still recognised by the version check.
