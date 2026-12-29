# Alexandria 3D
Work comes from docs/backlog.md. Read HANDOFF.md before any task: it stays the reference for the architecture and the data contract.

- Work on one task ID at a time. Don't touch files outside its scope.
- Investigate and give a short plan first. In a batch marked `Approved: yes`, continue without waiting. Outside one, write code only after Mostafa approves the plan.
- Work on batch branches, `batch/<batch id>`. Only Mostafa merges and pushes main, and only Mostafa publishes.
- Stop at the end of each batch and wait for Mostafa's review. This replaces gates A, B and C.
- Don't add packages, change the data contract or change a decision without asking.
- Never edit data/raw or public/data by hand. Fix data in overrides.json or the script.
- Never invent map data. If something is missing in OSM, report it. Only exceptions: filler buildings, trees and street lamps, see docs/decisions/001-generated-filler.md, and decorative detail, see docs/decisions/002-decorative-detail.md. Building fronts come from free photos, for looking only, see docs/decisions/003-real-facades.md. Some shops come from free photos, see docs/decisions/004-shops-from-photos.md; Mostafa said on 2026-12-26 that more can be added without asking. One front may be shown as Mostafa's own scan, see docs/decisions/007-scan-pilot.md.
- Don't copy geometry or images from Google Maps or Street View.
- No React state updates per frame. Use refs in useFrame.
- After each task: run typecheck, tests and build, attach a screenshot for visual work, then report PASS, FLAG or BLOCK against the task's "Done when" line.
