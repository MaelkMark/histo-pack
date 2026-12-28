# Optional test.json
Supply description and sections with title and questions. Each question needs type, topic, prompt, answer, points, explanation, source (kind:id), evidence (exact supporting excerpt in the record). Except for short input, supply distinct options and use zero-based indices for answer. Verify meaning and answerability editorially; excerpt matching alone cannot establish either.

Single and boolean: one index, positive weight. Multiple: one point per correct pick minus wrong picks, floor zero. Order and chain: permutation, one point per adjacent pair; order needs at least five events and their event IDs parallel to options. Match, group, gap, source, figure and map: one index per item in items, one point each. Add passage for source, embed for chart or figure. Keep comparable tasks close in weight; split long lists.

## Short input (input)
Set `inputType` to `year`, `person` or `term`, and `points` to 1. Omit options, items and optionTypes. Use `answer` as a list of accepted strings, canonical answer first, for example `["Béla IV","King Béla IV"]`. The viewer ignores case, repeated/outer whitespace and Unicode composition differences. It does not guess spelling, remove accents or infer equivalent names or date notation: list any defensible variants explicitly. Ask for the format in the prompt when needed. No sentences or essays.

## Select lists (match, gap, source, figure, map)
Every item shows its own dropdown. Add `optionTypes`, one word per option (`date`, `person`, `place`, `number`, `event`, `term`, ...). An item's dropdown then lists only options with the same type as its correct answer, so a date never appears under a question about a person. Each type that is asked needs at least two unused extra options. Without `optionTypes` all options form one type.

```json
{"type":"source","items":["Who wrote it?","When?"],"options":["Béla IV","Friar Julian","Master Roger","1222","1235","1241"],
 "optionTypes":["person","person","person","date","date","date"],"answer":[2,5],"points":2}
```

## Map tasks
For regional questions on a worldwide atlas, set optional `bounds` to `[west,south,east,north]` within the atlas. Frame the region so the target borders and numbers are both readable; the viewer extends the frame if needed to keep numbered anchors visible. Check the inline map and enlarged view. Use explicit coordinates when a country spans multiple regions. Keep a worldwide frame only for worldwide questions.
`highlight` (a country id) colours one country. `markers` draws numbered circles, one per item and in item order: `{"country":"hungary"}` or `{"lon":19.1,"lat":47.5}`. Optional `date` (YYYY-MM-DD) picks the map day; otherwise the atlas `initial` day is used.

```json
{"type":"map","date":"1241-04-11","items":["1. Area","2. City"],"markers":[{"country":"poland"},{"lon":19.05,"lat":47.5}],
 "options":["Bulgaria","Buda","Poland","Venice","Esztergom","Pressburg"],
 "optionTypes":["country","city","country","country","city","city"],"answer":[2,1],"points":2}
```
Always use arrays for answer, even [0]. For option-based questions index the original options. The viewer sorts each dropdown and the gap bank, preserving those indices. Use date or year for chronological choices (ISO, full Hungarian or English month names; use one format per list), number for plain numbers and descriptive types for other lists. See [writing](WRITING.md).
