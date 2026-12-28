# Map scenes

A UTF-8 scenes.json maps event file stems to scene settings. Do not write executable code. Example: {"muhi":{"focus":[20.93,47.98,3],"places":["muhi"]}}. Give every event a scene. Places automatically frame the camera unless focus is specified. Use explicit focus for broad overviews or events without cities. A missing scene inherits the event start date, atlas center, default places and current settings. A missing day/month uses the beginning of that period as the display anchor, not evidence for the day an event occurred. For a dated snapshot during a longer event supply date explicitly.

- **activeCountries** and **relatedCountries**: disjoint arrays of atlas country IDs visible on the scene date. Example: `{"activeCountries":["poland"],"relatedCountries":["germany"]}` (use your own atlas IDs). Strong white stripes mark direct participants, thinner translucent stripes mark related countries. For a treaty, mark all mapped parties equally active. For war, mark countries where fighting happens active and outside attackers and supporters related. Use the strongest applicable role once. Check sources in the event article. A venue alone belongs in places, never in either list; use empty arrays for city-only events. Missing lists produce no stripes. The reader can switch this layer off.
- **focus**: [longitude, latitude, zoom] (1–64). Use geographic degrees, east/north positive. Outside the atlas, the locator displays relative positions without sovereign borders.
- **places**: ordered city IDs in the selected edition’s place register. Use the spelling of the keys, not localized labels. Use only locations relevant to the event.
- **date**: optional YYYY-MM-DD. Must be within the atlas. Do not substitute a signature date for an effective date without an explicit editorial reason.
- **arrows**: optional array of routes, each an ordered list of at least two IDs from places. These connect reference locations schematically and are not surveyed routes. Cite evidence in the article. Do not infer troop positions.
- **losses**: enable the Trianon edition’s historic county minus treaty-era territory overlay when relevant. The 1910 reference and 2019 outline are not general-purpose substitutes for another topic.
- **layers**: optional object of boolean overrides for cities, routes, transfers, modern, names or legend. Omit unless essential. User settings persist; overrides expire on scene exit.

Use map.json cities as the place register. See [MAP](MAP.md).
