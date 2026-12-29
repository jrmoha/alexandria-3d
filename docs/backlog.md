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

### A2 [blocked] One command for speed
Add `npm run perf`, using the method in `docs/performance.md`. It prints the most draw calls, the most triangles and the download size, and fails over the limits: 200 draw calls and 8 million triangles.
Done when: it passes on today's code, and fails in a test with a lower limit. Frame rate is printed, but doesn't fail the command.
Result: BLOCKED. Today's code is over the triangle limit, so the command can't pass on it: 8.59 million at 375, 33, and the limit is 8 million. Draw calls are fine, 170 at most, and so is the frame rate, 60 fps. The same script gives 6.56 million on commit 784487f, where docs/performance.md says 6.61, so the count is right. O5's campus trees took it from 6.72 to 8.31 million. Passing needs a change to the map, which is outside this task, or a higher limit, which is Mostafa's decision. The command works but wasn't reviewed. It is kept in `git stash list` as "A2: npm run perf, finished but not reviewed".

## Batch B: real materials and light

Approved: no
New packages: none

### B1 [todo] Walls and glass react to light
Change walls to `MeshStandardMaterial`. Plaster is rough, glass is smooth. Night windows keep working.
Done when: photo-1, photo-4 and the night views show it, all other views have no faults, and `npm run perf` passes.

### B2 [todo] Light from the sky
Light the scene from the sky's own colors, and update it when the hour changes, not every frame.
Done when: pictures at 7:00, 12:00, 18:00 and 22:00 differ in color and brightness as the sky does, and glass shows the sky.

### B3 [todo] The rest of the materials
Change the other 38 basic materials where light matters. Keep the cheap one for far things, and write down which and why.
Done when: no view got worse, and `npm run perf` passes.

### B4 [todo] Sharp shadows close by
Sharp shadows within about 40 m, softer ones beyond that, with no visible line between them.
Done when: balcony railings cast readable shadows in photo-1, and `npm run perf` passes.

## Batch C: the building kit, on one street

Approved: no
New packages: none
Needs: Blender installed on the Mac

### C1 [todo] Choose the street and the styles
Choose one street of about 100 m. From the photos in `docs/reference/`, describe 3 building styles: which parts, sizes, colors and wear.
Done when: `docs/reference/kit.md` lists each part with its size and the photo it is based on.

### C2 [todo] First 10 parts
Make balconies, shutters, cornices, doors, shopfronts and AC units with Blender scripts in `scripts/kit/`, so they can be made again. Each has a detailed and a simple version.
Done when: one command makes all files, together under 3 MB, and a picture shows every part next to a 1.7 m figure.

### C3 [todo] Dress the street
Place the parts by rule on that street only, instanced, and the same on every build.
Done when: the street has no two equal fronts side by side, nothing blocks doors or signs, and `npm run perf` passes.

### C4 [todo] Wear and dirt
Rain marks under balconies, dirt at the base, faded paint, cables. Vary them per building.
Done when: the look reviewer names other things than "too clean" in question 7, and no stain repeats side by side.

## Ideas

Things noticed along the way. Not approved.

- With cars switched on, `?still` hides the parked ones too, so the pictures never show them, but you still bump into them.
- Draw the trees in tiles of 90 m, so those out of sight are skipped. Tried in a throwaway copy: 6.49 million triangles instead of 8.59, but 191 draw calls instead of 170. A2 passes with it.
