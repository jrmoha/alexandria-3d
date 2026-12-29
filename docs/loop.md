# How the loop works

```
/plan-batch  ->  Mostafa approves  ->  /goal runs /task again and again  ->  Mostafa walks the map and merges
                                          plan > build > check > 3 reviewers > fix > commit
```

| Part | Job |
|---|---|
| `docs/backlog.md` | The only list of work. Survives new sessions |
| `/plan-batch` | Turns a wish into checkable tasks |
| `/task` | Does one task, from plan to reviewed commit |
| 3 reviewers | Look, code and map facts, each in a fresh context |
| `guard.mjs` | Blocks commits that fail a check, commits and pushes to main, publishing, and hand edits to map data |
| `/goal` | Starts the next turn until the batch is finished |

## Run a batch

1. Write `Approved: yes` in the batch and commit it on `main`.
2. Start a new Claude Code session in auto mode.
3. Paste this, with the batch letter changed:

```
/goal Batch A in docs/backlog.md is finished. Use the task skill for one task at a time. It is finished when the output of `node .claude/skills/task/backlog.mjs`, shown after the last commit, has "todo 0" and "doing 0" for Batch A and no PROBLEM line, and `git status --short` is empty. Don't start another batch, don't write "Approved: yes", and don't touch main. Or stop after 40 turns.
```

`/goal` alone shows its progress. `/goal clear` stops it.

## After a batch

1. Read the `Result:` lines, blocked ones first.
2. Run the app and walk the changed streets yourself. The reviewers only see still pictures.
3. Merge the branch, or write what is wrong as new tasks.
4. If the same problem came back twice, add a rule to `CLAUDE.md` or a line to a reviewer.
