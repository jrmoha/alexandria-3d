# 009: Shops from Overture Maps

Date: 2026-12-29. Approved by Mostafa.

**Problem:** the free photos of this area are used up, and OSM names few shops, above all in the east.

**Decision:** shops that OSM and the photos don't have come from [Overture Maps](https://docs.overturemaps.org/guides/places), release 2026-12-16.0. Their ids start with `ovt/`.

| | Number |
|---|---|
| Places in our area | 1,279 |
| Overture is at least 70% sure | 404 |
| Added to the map | 82 |
| Of those, with a sign on a shop front | 81, and 19 of them east of x = 400 |

**The spots are approximate.** For 45 places with exactly the same name in OSM, half are within 13 m, and a quarter are 37 m or more off. So the street is often right, but the door can be wrong. Some shops may have closed.

**Rules** (`scripts/overture.ts`)
- OSM and photo shops always win. None of their signs moves.
- Only shops, cafés, restaurants, banks and hotels. No clinics, offices, travel agents, schools or bars.
- Left out: a shop with a name that sounds the same within 150 m, also between Arabic and Latin letters. The same Overture name twice within 400 m. Three or more places on exactly one spot. University, school and hospital grounds.
- Fifteen more are left out by hand, after comparing every shop with its neighbors, each with its reason in the script.
- Signs show one language, without the branch or the city.
- They choose last, and only take a free shop front within 15 m. China House found none, so it has no sign. They also keep clear of the Adda Building's two entrances, which would cover them.

**What to know**
- What a front looks like is still made up. Only the name and the type are real.
- `scripts/overture.sql` downloads the list again. It needs the DuckDB command line tool, and a current release date.
- Licenses: `public/licenses/`. Nine of the shops are from Foursquare (Apache 2.0), the rest from Meta, Microsoft (CDLA Permissive 2.0) and AllThePlaces (CC0).

**Since batch P (2027-01-02):** 81 shops are added, 79 of them with a sign on a shop front, and sixteen are left out by hand. Street photo 3 shows another shop at the spot of محمصة مفيد, and Santos has its name on a roof.

**To undo:** in `scripts/build-area.ts`, leave out `shops`, then run `npm run data`.
