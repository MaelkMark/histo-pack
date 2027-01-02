# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## Unreleased

- Fixed: fill-in quizzes in the textbook needed Enter to be pressed twice, and the result of a checked answer disappeared when you left the field.
- Playing a battle map from its overview now goes to the first step at once.
- Pressing play with the map's date slider at its very end now starts the playback over at once.
- Life spans is now at the top of the combined Filters menu shown in narrow windows.
- The All option in the Categories and Countries filters of the timeline now toggles: it hides everything when all options are already checked, and checks all of them otherwise.
- A new Date line switch on the Timeline tab, on by default. Turn it off to hide the vertical line that marks the date of the map.
- A new Compact timeline switch on the Textbook tab, on by default. Turn it off to see event labels on the timeline, as on the Timeline tab; the zoom, position and height stay the same.
- Resume sync, and following the text on the Textbook tab, no longer reset the zoom of the timeline. The highlighted period is centred, and the timeline zooms out only if the period does not fit.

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
