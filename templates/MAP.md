# Regional atlas

Write map.json, e.g.
```json
{"first":"1241-01-01","last":"1242-12-31","initial":"1241-04-11","bounds":[14,44,26,52],"countries":{"Hungary":{"id":"hungary","name":"Kingdom of Hungary","color":"#506f84"}},"cities":{"muhi":{"name":"Muhi","lon":20.93,"lat":47.98}},"dates":{"1241-04-11":"Muhi"}}
```
Use west, south, east, north in degrees. Fit only the relevant era and region, including markers and campaign routes. Use signed padded years (-0044-03-15), no year zero. Run python tools/make_atlas.py TOPIC --list before translating; key countries by exact dataset name, keep IDs stable across countries.json, scenes, quizzes and tests. Supply every label in the document language, including small territories. For every language, explicitly map even unchanged names and cover every date in historical aliases. Run --list again and review every label; validation checks coverage, not translation quality. Check each date visually; never infer sovereignty or ethnicity from a fill.

Do not give a country a gray `color`: gray means unclassified or unnamed land.

## Alliance coloring

The map defaults to Alliances when the atlas defines more than one distinct alliance name. Repeating one name over multiple date ranges does not count as multiple alliances. Otherwise the map defaults to Countries.

1. **Choose the main groups before choosing colors.** Use the historically supported alliances or blocs that explain the topic and fit the requested scope. Use the same group name and base color across dated entries. Don't split a bloc by region, accession date, or individual country just to assign more colors. Leave countries without a supported assignment uncolored by any alliance; the neutral fill means unclassified, not necessarily historically neutral.
2. **Give each main group a distinctly different hue.** Pick a historically recognizable color associated with the alliance or its leading state where useful, then prioritize contrast with the other blocs, neutral fill, and borders. For example, a Cold War overview can use blue for the USA and its partners and red for the USSR and its partners. Do not reuse those colors as a fixed rule for other topics. If no association is useful, choose contrasting hues rather than inventing symbolism.
3. **Use shades for meaningful subgroups, not for incidental details.** When a subgroup helps answer the map's historical question, give it a visibly lighter or darker shade of its parent hue (for example, shades of blue for NATO members and of red for Warsaw Pact members). Keep the same hue for other partners in the parent bloc. Use a short legend label that names the subgroup, and explain what the shade means; it does not imply stronger loyalty unless that is explicitly supported. Use country-specific hover labels for details like founding membership, accession, or bilateral ties that do not need another swatch.
4. **Review the result at important dates.** Assign at most one active fill entry per country on each date. Split entries as memberships or hover labels change; if using a subgroup shade, its members use that shade instead of the parent fill on that date. Keep the legend short, and check that the main hues are clearly distinct, subgroup shades visibly related but distinguishable, and labels meaningful without relying on color alone.

`alliances` contains entries such as:
```json
{"name":"USA and partners","color":"#506f84","from":"1949-04-04","to":"1952-02-01","members":["usa","norway"],"labels":{"norway":["NATO founding member"]}}
```
The range includes `from` and ends at the beginning of the month containing `to`. The example illustrates the format, not a complete membership list. Use documented dates and aligned month boundaries. The legend shows each active fill once, listing its distinct group names; hover labels do not enter the legend.

Validation and bundling build automatically. Initial downloads need internet; reuse .cache offline. Missing data is a blocker, not permission to omit the atlas. Before 1886: [historical-basemaps](https://github.com/aourednik/historical-basemaps), GPL-3.0, coarse snapshots starting at 3000 BCE, not daily borders. From 1886: [CShapes 2.0](https://icr.ethz.ch/data/cshapes/), CC BY-NC-SA 4.0. Preserve attribution, licence, source and modification notices; flag noncommercial/share-alike and redistribution constraints. Check unsupported years and disputed frontiers with the user. See [scenes](SCENES.md) and [campaigns](CAMPAIGNS.md).

The builder rejects end dates after 2019. For a narrow BCE timeline set explicit integer timeline bounds and ticks in topic.json and inspect labels. The atlas and timeline have separate bounds. Check for overlapping numbered markers at normal zoom and in the enlarged exam map.
