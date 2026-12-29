// Prints the state of docs/backlog.md. The /goal check reads this output.
import { readFileSync } from 'node:fs';

const STATES = ['todo', 'doing', 'done', 'blocked'];
const text = readFileSync(process.argv[2] ?? 'docs/backlog.md', 'utf8');
const problems = [];
const batches = text.split(/^## Batch /m).slice(1).map((part) => {
  const id = part.match(/^\w+/)[0];
  const tasks = part.split(/^### /m).slice(1).map((body) => {
    const head = body.match(/^(\w+) \[(\w+)\] (.+)/);
    if (!head) throw new Error(`Can't read this task heading: ${body.split('\n')[0]}`);
    const [, task, state, title] = head;
    if (!STATES.includes(state)) problems.push(`${task}: unknown state "${state}"`);
    if (!/^Done when: \S/m.test(body)) problems.push(`${task}: no "Done when"`);
    if (state === 'done' && !/^Result: .*PASS/m.test(body)) problems.push(`${task}: done without a PASS result`);
    if (state === 'blocked' && !/^Result: \S/m.test(body)) problems.push(`${task}: blocked without a reason`);
    return { task, state, title };
  });
  return { id, approved: /^Approved: yes/m.test(part), tasks };
});

for (const { id, approved, tasks } of batches) {
  const count = STATES.map((s) => `${s} ${tasks.filter((t) => t.state === s).length}`).join(', ');
  console.log(`Batch ${id} (${approved ? 'approved' : 'NOT approved'}): ${count}`);
}
const open = batches.filter((b) => b.approved).flatMap((b) => b.tasks);
const next = open.find((t) => t.state === 'doing') ?? open.find((t) => t.state === 'todo');
console.log(next ? `Next: ${next.task} ${next.title}` : 'Next: nothing. Every approved task is done or blocked.');
for (const problem of problems) console.log(`PROBLEM ${problem}`);
process.exitCode = problems.length ? 1 : 0;
