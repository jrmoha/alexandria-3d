---
name: task
description: Do the next approved task from docs/backlog.md, from plan to reviewed commit. Use when working through the backlog, when a goal is active, or when Mostafa says "next task".
---

# One task, start to finish

Current state:
!`node .claude/skills/task/backlog.mjs || true`

Do exactly one task: the one after "Next:". If there is none, print the state and stop.

1. **Branch.** Work on `batch/<batch id>`. Create it from `main` if it doesn't exist.
2. **Claim.** Set the task to `[doing]`.
3. **Plan.** Read the code it touches and the matching file in `docs/decisions/`. Write a plan of at most 10 lines in chat. The batch is already approved, so don't wait.
4. **Before pictures.** For visual work, run `npm run shots -- before`, unless the task creates that script.
5. **Build it.** Stay inside the task's scope. Write down other problems you see under "Ideas" in the backlog, and don't fix them.
6. **Check.** Run typecheck, lint, tests and build. For visual work, also run `npm run shots -- after` and `npm run perf`.
7. **Review.** Start the reviewers together, in fresh contexts. Give each one the task text, the diff range and the picture paths. Don't tell them what you think of the result.
   - `code-reviewer`: always
   - `look-reviewer`: when anything visible changed
   - `map-checker`: when data, names, places, shapes or licenses changed
8. **Fix.** Fix every BLOCK, then ask the reviewer who found it again. At most 2 rounds.
9. **Close.** Add a `Result:` line, set `[done]`, and make one commit named `<task id>: <what changed>`.
   - Example: `Result: PASS. code PASS, look PASS, map not needed. 184 draw calls, 60 fps.`
10. **Report.** Run `node .claude/skills/task/backlog.mjs` and show its output.

## When to stop trying

Undo the task's changes, set `[blocked]`, write the reason in `Result:`, commit the backlog, and go to the next task when:
- a reviewer still says BLOCK after 2 rounds
- it needs a new package that the batch does not name, a changed decision, a changed data contract, money or an account
- it needs a fact about the real place that isn't in our sources

Skip tasks that depend on a blocked one: block them too, and name the cause.

Never weaken a test, a budget or a "Done when" line to finish a task. Never write that a reviewer passed something it didn't see.
