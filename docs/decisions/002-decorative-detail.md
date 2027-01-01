# 002: Decorative detail

Date: 2026-12-25. Approved by Mostafa after T3.

**Problem:** the map data is accurate, but the view looks plain.

**Decision:** the app may add decoration that OSM does not have, in three steps:
1. Buildings and streets: balconies, shutters, cornices, awnings, AC units, roof tanks and dishes, worn plaster, windows and stone bases at the street, light from shops, kiosks and windows at night, sidewalks, road paint, lines in car parks, what yards are paved with, sea wall
2. Light and air: sky, clouds, stars, soft shading, glow, better water
3. Life: cars, taxis, people, benches, seagulls, sound

**Added 2026-12-26 (L1 to L5, approved by Mostafa):** paving up to the walls, crossings and manholes, shop interiors, closed-in balconies, washing, rain pipes, entrance doors, pigeon lofts, stone blocks at the shore, and made-up buildings and roads outside the map, where you can't walk. None of it is in `raml.json`.

**Added 2026-12-26 (S1 to S3, approved by Mostafa):** shop fronts of different widths, some two floors tall, with entrances that fit the type of place.

**Added 2026-12-26 (M1 to M5, approved by Mostafa):** the tram station's roofs, benches, poles and wires, kiosks, ad boards without brands, and café tables and plant pots. Fountains, bins, water taps, platforms and shelters are real OSM objects. Their spots are in `station.ts` and `streetPlaces.ts`, because `raml.json` has no field for them.

**Added 2026-12-30 (C4, approved by Mostafa):** rain marks, dirt and cables on building fronts.

**Added 2026-12-31 (F5, approved by Mostafa with batch F):** rain marks, dirt and wear on shop fronts, awnings, sidewalks and street lamps.

**Added 2026-12-31 (G2, approved by Mostafa with batch G):** dirt and wear on the tram track, kiosks, ad boards and bins.

**Added 2027-01-01 (J3 and J4, approved by Mostafa with batch J):** hanging signs of doctors and lawyers without names or readable text, and repairs and worn paths on squares.

**Added 2027-01-01 (K2 and K3, approved by Mostafa with batch K):** dirt and wear on the platform, roof and columns of the station, and on the signs of doctors and lawyers.

**Added 2027-01-01 (L5, approved by Mostafa with batch L):** dirt and wear on the station's brick shops, their metal doors and the clock tower.

**Switched off for now:** people, cars and sound, in `src/shared/features.ts`.

**Limits:** streets, names, footprints, building heights and `raml.json` don't change. Decoration is made when the app loads, by rule, and is the same on every visit. No packages are added.

**To undo:** remove `Details` and later decoration components from `Scene.tsx`.
