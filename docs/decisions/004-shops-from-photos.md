# 004: Four shops from photos

Date: 2026-12-26. Approved by Mostafa.

**Problem:** free 2024 photos of Nabi Daniel Street show shops that OSM doesn't have, and names could only come from OSM.

**Decision:** four shops are added by hand in `data/overrides.json`, under `places`. Their ids start with `photo/`, and each has the link to its photo.

| Shop | Photo | How sure is the spot |
|---|---|---|
| محمود عقيلة مصطفى (bicycles) | [03](https://commons.wikimedia.org/wiki/File:El_Nabi_Danial_Street_03.jpg) | Good: on the corner of a lane, beside Bonbon, which OSM has |
| فواز | [02](https://commons.wikimedia.org/wiki/File:El_Nabi_Danial_Street_02.jpg) | The right side of the street, within about 15 m. What it sells is unknown |
| Dody (clothes), قطونيل (clothes) | [02](https://commons.wikimedia.org/wiki/File:El_Nabi_Danial_Street_02.jpg) | The right side and order, but about 20 m too far north: the map has the cathedral's wall where they stand |

Photos: CC BY 4.0, 18 May 2024. Only names and colors are used, not logos. Any other shop from a photo needs Mostafa's yes first.

**To undo:** empty `places` in `data/overrides.json` and run `npm run data`.
