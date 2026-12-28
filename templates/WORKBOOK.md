# Workbook authoring

Ask about length, depth, quiz count and formats, figure count and map count before writing. Use the existing section metadata (chapter, order, event, title, sources). Keep chapters contiguous in reading order. Give each scene its own section. Link people, events, terms and countries and mark other recall facts with **bold**. Study mode masks these and dates in paragraphs; click or tap to toggle. Each section opens on its own page. The toolbar reset clears all pages’ exercises, reveals and embeds and returns to the beginning. Progress counts each section equally and tracks scrolling within it. Solutions fill the controls without adding points; ordering quizzes show dates, while other quizzes explain the answer. Section links also populate the graph. Correctly submitted answers are stored in the browser's local storage for this document and restored with their feedback and score. Changing an answer removes its saved result; reset clears saved results. Incorrect answers, revealed solutions, and reading position are not saved. Browser storage may be unavailable or cleared, and is not shared across browsers or devices.

After a lead paragraph add standalone ![[kind:id]] lines separated by blank lines. Define each key "kind:id" in embeds.json. Every entry needs title. Example: {"remember:key":{"title":"Remember","text":"Compare the two dates."}} for ![[remember:key]].

- figure: image (images/name.jpg, png or webp), alt and source ID, or person ("person:id") with credited portrait.
- table: rows of equal-length string arrays, first row headings.
- chart: rows of [label, nonnegative number]. Give units in title.
- family-tree: rows of names by generation for one lineage; group partners into one label. Not a branching pedigree editor.
- document: text and credit. Label paraphrases. remember: text.
- battle-map: event ID matching a campaign. Both map formats need a prepared scene atlas.
- quiz: mode and fields below; why (explanation) is required except for order. The title is the question.

Mode | Fields
---|---
single | options (distinct strings); answer is one option
image | single plus figure fields; use neutral alt text
multiple | options and answer (array of correct options)
boolean | answer true or false
fill | answer array of acceptable strings, case-insensitive
match | options (left) and answer (correct right labels in corresponding order)
order | options in chronological order; events is an equally sized array of distinct event IDs in the same order. Event start dates must be strictly ordered and precise enough to distinguish adjacent events. The quiz shuffles the items; drag or use the up/down arrow keys to reorder them. Dates appear after a correct answer or when the solution is revealed.
map | answer is a country ID visible on the initial atlas date
