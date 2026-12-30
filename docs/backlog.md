# Backlog

The loop works from this file. `node .claude/skills/task/backlog.mjs` shows its state.

- States: `[todo]`, `[doing]`, `[done]`, `[blocked]`
- Only Mostafa writes `Approved: yes`. That approves every task in the batch, and no new packages except those the batch names
- Every task needs a `Done when:` line. Finished and blocked tasks need a `Result:` line

## Batch A: measure first

Approved: yes
New packages: `playwright`, for development only

### A1 [done] The same pictures every time
Add `npm run shots -- <name>`. It opens the built app and saves pictures from 12 fixed views to `shots/<name>/`, which git ignores: the 6 photo views, plus the Corniche, the station, a shopping street, a quiet side street, a street in the east, and one view from above. Add an `hour` option to the address, and take 4 of the views at night too. People, cars, the sea, the sky and the tram stand still or are hidden.
Done when: two runs of the same code give 16 pictures each, and no pair differs in more than 0.5% of its pixels.
Result: PASS. code PASS, look not needed (the map looks the same), map not needed. 16 pictures in about 80 seconds, and the worst pair differs in 0.0001% of its pixels.

### A2 [done] One command for speed
Add `npm run perf`, using the method in `docs/performance.md`. It prints the most draw calls, the most triangles and the download size, and fails over the limits: 200 draw calls and 8 million triangles.
Done when: it passes on today's code, and fails in a test with a lower limit. Frame rate is printed, but doesn't fail the command.
Result: PASS. code PASS, look not needed (all 16 pictures are the same to the pixel), map not needed. 182 draw calls, 6.49 million triangles, 60 fps, 2.60 MB. The map was over the limit at first, with 8.59 million triangles, so Mostafa approved drawing the trees in tiles as part of this task.

## Batch B: real materials and light

Approved: no
New packages: none

### B1 [done] Walls and glass react to light
Change walls to `MeshStandardMaterial`. Plaster is rough, glass is smooth. Night windows keep working.
Done when: photo-1, photo-4 and the night views show it, all other views have no faults, and `npm run perf` passes.
Result: PASS. code PASS, look FLAG (glass of enclosed balconies is still the old material, lamps leave no glint in windows, far windows are a little flat), map not needed. 182 draw calls, 6.49 million triangles, 60 fps.

### B2 [done] Light from the sky
Light the scene from the sky's own colors, and update it when the hour changes, not every frame.
Done when: pictures at 7:00, 12:00, 18:00 and 22:00 differ in color and brightness as the sky does, and glass shows the sky.
Result: PASS. code PASS, look FLAG (shaded roads are slightly blue by day), map not needed. Wall and shop windows show the sky, or the real roofs in front of it. The glass of enclosed balconies and of the blue tower doesn't yet, and moves to B3. 182 draw calls, 6.49 million triangles, 60 fps.

### B3 [done] The rest of the materials
Change the other 38 basic materials where light matters. Keep the cheap one for far things, and write down which and why.
Done when: no view got worse, and `npm run perf` passes.
Result: PASS. code FLAG and look FLAG, both without a BLOCK. Fixed after the reviews, and not reviewed again: manhole covers that vanished in the road, signs that shone too much, colored glass that lost its color, and one wrong sentence. Left: the blue tower looks pale from high above. map not needed. 182 draw calls, 6.49 million triangles, 60 fps. The cheap materials are listed in docs/performance.md.

### B4 [done] Sharp shadows close by
Sharp shadows within about 40 m, softer ones beyond that, with no visible line between them.
Done when: balcony railings cast readable shadows in photo-1, and `npm run perf` passes.
Result: PASS. code PASS, look PASS, both in round 2, map not needed. Railing shadows in photo-1 are readable at 7:00 and 8:00, and only faint streaks at 10:00, when the map opens. Mostafa decided that 8:00 counts, and allowed a second shadow light. 183 draw calls, 6.83 million triangles, 60 fps. About 134 MB more graphics memory, calculated. Not tested: weaker computers, and shadows while walking or dragging the clock.

## Batch C: the building kit, on one street

Approved: no
New packages: none
Needs: Blender installed on the Mac

### C1 [done] Choose the street and the styles
Choose one street of about 100 m. From the photos in `docs/reference/`, describe 3 building styles: which parts, sizes, colors and wear.
Done when: `docs/reference/kit.md` lists each part with its size and the photo it is based on.
Result: PASS. code FLAG, map FLAG, both without a BLOCK. Their findings are fixed and were not reviewed again. look not needed. The street is about 90 m of Saad Zaghloul Street. All sizes are estimates, about 25% either way. No photo shows a house entrance door clearly, so that part has no source yet.

### C2 [done] First 10 parts
Make balconies, shutters, cornices, doors, shopfronts and AC units with Blender scripts in `scripts/kit/`, so they can be made again. Each has a detailed and a simple version.
Done when: one command makes all files, together under 3 MB, and a picture shows every part next to a 1.7 m figure.
Result: PASS. code FLAG, look FLAG, both without a BLOCK. Their findings are fixed and were not reviewed again. map not needed, because the map doesn't use the parts yet. 10 parts in 20 kinds, 2.5 MB together. The entrance door is a guess, because no photo shows one clearly.

### C3 [done] Dress the street
Place the parts by rule on that street only, instanced, and the same on every build.
Done when: the street has no two equal fronts side by side, nothing blocks doors or signs, and `npm run perf` passes.
Result: PASS. look BLOCK then FLAG, code FLAG, map FLAG. The BLOCK (shutters through balcony ends, waves on shutters) was fixed and confirmed. The code and map findings, and the last look findings, are fixed and were not reviewed again. 184 draw calls, 6.9 million triangles, 60 fps. The download grew from 2.6 to 5.4 MB. Picture: docs/screenshots/c3-street.jpg.

### C4 [done] Wear and dirt
Rain marks under balconies, dirt at the base, faded paint, cables. Vary them per building.
Done when: the look reviewer names other things than "too clean" in question 7, and no stain repeats side by side.
Result: PASS. look BLOCK, BLOCK, then FLAG. code FLAG, map FLAG. Both parts of "Done when" are met: "too clean" is no longer in the look reviewer's top three, and it found no stain that repeats side by side. The BLOCKs (cables with loose ends, a cable through the tower's ribs) were fixed and confirmed. The code and map findings are fixed and were not reviewed again. After the last look review the cables moved up about 0.3 m, because they cut into open shutters in 9 spots: measured against the real shapes, not reviewed again. Left as they are: bare plaster looks flat up close, number 47's white paint ends too softly, the tower's cable boxes are deep. 186 draw calls, 6.91 million triangles, 60 fps. Picture: docs/screenshots/c4-wear.jpg (the top row is before).

## Ideas

Things noticed along the way. Not approved.

- With cars switched on, `?still` hides the parked ones too, so the pictures never show them, but you still bump into them.
- `npm run perf` looks 3 ways at each place. The code reviewer looked 9 ways and found 187 draw calls by day and 188 at night, so about 12 are left, not 18.
- Older faults the look reviewer saw in B1: a thin white line across the shop windows in photo-6; paving stretched into streaks on curb faces (corniche, photo-6); dark dashes in the haze on the horizon (above); a half-closed roller door that hangs in the middle of a shop window (shopping); a gap in the trunk of the front palm in photo-2; two crossing stripes that overlap (east).
- The station clock shows 1:00 at every hour.
- White buildings are bright for such a dark sky at night (corniche, station), and stars show at 18:00 while the sky is still pink.
- The new materials of cars and people were not looked at, because both are switched off.
- Street lamp posts cast no sun shadow. It stands out more now that railings do.
- A thin white line crosses the shop windows in photo-6, at the same height on both sides of the street.
- On other streets, rain pipes can run in front of a shop or its sign. C3 fixed it only on Saad Zaghloul Street.
- Load the building kit (2.8 MB) only when someone comes near Saad Zaghloul Street.
- Shopfronts, awnings, sidewalks and lamps on Saad Zaghloul Street are still spotless next to the dirty walls.
- Doctors' and lawyers' signs hang on the fronts of Saad Zaghloul Street in photos 01, 09 and 10, and the map has none.
- Decision 002 lists worn plaster, but not rain marks or cables on fronts. One line would complete it.
