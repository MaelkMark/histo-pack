# History topic
UTF-8. Create topic.json with title and optional lang (document language, e.g. hu, en, fr or fr-CA; default hu), uiLang (controls only: hu or en; defaults to hu for Hungarian, en otherwise), start (event id), sidebar (person id). No viewer code or HTML.
Use sources.json and countries.json as objects keyed by id. Source entries contain title, absolute HTTP(S) url and optional locator (article, page, table). Countries use title, summary and sources. References must resolve locally. Attach only sources that support the article, including its dates. The validator checks references, not historical truth.

One .md file per record in events/, people/, terms/ and sections/. Filename stem is its id: lowercase ASCII letters, digits and internal hyphens. First line: JSON object. See [field schema](schema.json); unlisted types are nonempty strings. Use dates YYYY, YYYY-MM or YYYY-MM-DD, negative years for BCE; no year zero. Use end only for intervals. Map is a boolean per term. Section order is a positive integer in reading order across the book.
After metadata: blank-line-separated paragraphs. First paragraph is the lead. After the lead, events require 2/4/6 body paragraphs minimum for short/medium/long. preferences.json descriptions.length overrides length; default medium. No Markdown lists. Embeds work only in sections. Headings (##), tables and embeds do not count. Use **bold**, *italic*, and [[person:id|label]], [[country:id|label]], [[event:id|label]], [[term:id|label]], [[url:source-id|label]]. URL IDs resolve via sources.json; an absolute HTTP(S) URL also works. Use pipe tables with a header and --- divider. No raw HTML.
Textbook embed syntax: ![[figure:id]], ![[table:id]], ![[chart:id]], ![[battle-map:id]], ![[family-tree:id]], ![[document:id]], ![[quiz:id]]. See [WORKBOOK.md](./WORKBOOK.md) for the register and Remember boxes.
A textbook paragraph may name the event it is about: write {event:id} before its first word. While the reader is in that paragraph, the map and the timeline's date line show that event. Only sections accept the marker.

```
{event:poznan-gomulka} In June the workers of Poznań demanded bread and freedom.
```

Without a marker the viewer uses the event links in the text, and, within a paragraph, prefers those from the years of the section's event. Add a marker where that would mislead: the paragraph has no event link, it is about an event it does not link, or it is about a year outside the section event's years.

## Timeline
Optional topic.json timeline: {"first":1918,"last":1941,"categories":["Politics","Economy"],"periods":[[1918,"Revolutions"],[1920,"Consolidation"]],"focus":[1920,1921]}. Bounds and focus are inclusive years, period starts are ordered. Bounds expand to include all events. Omit configuration for automatic bounds. Use the optional event field short for a compact label. Full titles remain in articles and previews. Omit end for a point. An interval includes its final day, month or year at the stated precision.
Optional timeline.ticks: increasing years within the bounds for initial labels. Zoomed views calculate their own labels.
Events and people may list countries as an array of stable IDs from countries.json. Optional country color uses #RRGGBB. Multiple selected countries match any linked country. Untagged entries remain visible until a country filter is applied. Lifespans use born and died, clipped to the topic scale.

## Navigation
Terms link automatically on their first whole-word occurrence per article (including tables and emphasis). List inflected forms in aliases. Matching ignores case but respects accents; longer forms win. Shared ambiguous aliases are not auto-linked. Explicit links remain intact and count toward first use. Related links use both incoming and outgoing references. A–Z groups accented initials by base letter. Search ranks exact, prefix and substring matches, preferring titles, then aliases/short labels, then body blocks within each tier.

For every person, use their name as `title`, and supply `roles`, `groups`, `born`, and `died` wherever the history supports a date (see below). Never invent precision: use a known year or explain an uncertain or unknown date, or that the person is living, in the prose. The first paragraph is a self-contained short account for a reader who knows the topic but not this person: state role, country and key contributions. Follow it with a separate, fuller account explaining the background, actions and significance to a reader with less prior knowledge. Link names, events, terms and country references using normal article links.

`roles` lists the specific roles, the main one first: `"roles":[{"name":"Foreign Secretary of the United Kingdom","short":"Foreign Secretary","period":"1951–1955"},{"name":"Prime Minister of the United Kingdom","short":"UK Prime Minister","period":"1955–1957"}]`. `name` is the correct, full role title shown in the details (`"President of the United States"`). Achievements such as author of the containment theory or first man in space do not belong in it; write them in the person's first paragraph. The People card has room for one line of about 20 characters, so when `name` is longer add `short`, using commonly known abbreviations: `{"name":"President of the United States","short":"US President","period":"1953–1961"}`. `short` appears only on the list card. Keep the years out of `name` and put them in `period`, free text in the document language (`"1940–1945, 1951–1955"` for two terms in one office). Research the period and attach a source; omit `period` only where an interval makes no sense (a one-off achievement). The person picker shows the first role's `short` (or `name`), the details card shows every role with its period below it.

`groups` is a hidden, less specific classification that fills the role filter and is shown nowhere else: `"groups":["foreign minister","prime minister"]`. Use short lowercase nouns in the document language without country, organisation or dates (president, prime minister, party leader, diplomat), list each group the person belongs to, and reuse exactly the same words across the topic. Aim for a handful of groups, not one per person. Older topics with a single `role` string still build.

Optional person portrait: set "portrait":"images/apponyi.jpg" and "portraitSource":"photo-apponyi". Place the local JPEG, PNG or WebP under images/ (simple ASCII filename, letters, digits, hyphens or underscores). Add a sources.json record with photographer, collection, license and source URL. Omit both fields for initials. Invalid file references fail validation; browser decode errors retain initials.

Minimum event example (events/turning-point.md, schematic structure only; replace each paragraph with researched prose):
```
{"title":"Turning point","date":"1241","category":"Politics","sources":["unverified"]}

Lead.

Context.

Cause.

Decision and mechanism.

Consequences.
```
For a source-checked topic replace unverified with actual source IDs. Use {} for an empty register. Keep preferences.json beside topic.json; the author, not the viewer, applies preferences.
