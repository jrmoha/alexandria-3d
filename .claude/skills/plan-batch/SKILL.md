---
name: plan-batch
description: Turn a goal for the map into a small batch of checkable tasks in docs/backlog.md.
argument-hint: "[what the batch should achieve]"
disable-model-invocation: true
---

# Plan a batch

Goal: $ARGUMENTS

1. Look at the code, the newest pictures and the "Ideas" list. Don't change code.
2. Ask Mostafa what you can't find out yourself, in one message.
3. Write 3 to 7 tasks in `docs/backlog.md`, in the format at its top. Each one:
   - fits in one commit and changes one thing
   - has a "Done when" that a command or a picture can prove. "Looks better" isn't enough
   - names the views it should change, if it is visual
4. Put the riskiest task first. If it fails, the rest may not be worth doing.
5. For work that will be repeated all over the map, first do it on one street, and make rolling it out a later batch.
6. Set `Approved: no`, show the batch, and stop. Only Mostafa changes it to yes.
