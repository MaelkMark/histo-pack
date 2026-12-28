# Optional campaign content

Use a UTF-8 campaigns/ID.json beside events/ID.md. Match the event stem and exact start/end dates. Copy the campaign source entries into the topic source register; the validator checks for mismatches. Use the same language as the document for site titles, summaries and bodies.

- **focus**: longitude, latitude, zoom (1–64). On worldwide maps zoom closely enough to separate routes. Prepare atlas coverage for the whole theater first. Add stage dates to map.json dates.
- **forces**: stable IDs with Hungarian name, English name and color. The legend filters these IDs.
- **stages**: strictly increasing ISO dates and two interface labels. Index from zero. The first and last must match event metadata. Use documented changes, not invented daily positions.
- **moves**: force, localized formation labels, inclusive start/end stage indices, type advance, retreat or line, and three longitude/latitude pairs for a schematic quadratic curve. Do not treat these as exact positions or scale width as a troop count.
- **pockets**: optional stage-bounded schematic ellipses, geographical center and positive radii in atlas viewBox units.
- **sites**: title, first/last dates, x longitude, y latitude, participating forces, summary, body, source IDs, and icon. The supported pictograms are khanda, ship, anchor, jet-fighter, shield-halved, explosion and star. Cite contradictory endpoints in the body. Do not fill missing casualty figures from memory.

The narrowed slider starts on a separate whole-campaign overview, before the first calendar day. Play waits 1.8 seconds at each stop. Overview arrows show different phases together, not simultaneous positions. Set an individual move's optional "overview" field to false to omit a crowded secondary segment from the combined view only. Dated stages retain that movement.


Use event (stem), focus, forces, stages, moves, pockets, sites and sources. Exact JSON shape: [Hastings](../examples/norman-conquest/campaigns/invasion.json).
