// Runs before every edit and shell command. Exit code 2 blocks it, and stderr tells Claude why.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

const { tool_name: tool, tool_input: input = {}, cwd } = JSON.parse(readFileSync(0, 'utf8'));
const root = process.env.CLAUDE_PROJECT_DIR ?? cwd;
const block = (why) => {
  console.error(why);
  process.exit(2);
};

if (tool === 'Edit' || tool === 'Write') {
  const file = relative(root, input.file_path ?? '').replaceAll('\\', '/');
  if (/^(data\/raw|public\/data)\//.test(file)) {
    block(`${file} is never edited by hand. Change data/overrides.json or a script, then run npm run data.`);
  }
}

if (tool === 'Bash') {
  const command = input.command ?? '';
  const git = (verb) => new RegExp(`\\bgit\\b[^;&|\\n]*\\s${verb}\\b`).test(command);
  const branch = spawnSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' }).stdout.trim();

  if (git('push') && (branch === 'main' || /\bmain\b/.test(command))) block('Only Mostafa pushes main. Push the batch branch instead.');
  if (/\bgh\s+workflow\s+run\b/.test(command)) block('Only Mostafa publishes the site.');
  if (git('commit')) {
    if (branch === 'main') block('Commit on the batch branch, not on main.');
    if (/--no-verify/.test(command)) block('Checks can not be skipped.');
    for (const script of ['typecheck', 'lint', 'test', 'build']) {
      const run = spawnSync('npm', ['run', script], { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
      if (run.status !== 0) block(`npm run ${script} failed, so nothing was committed.\n${(run.stdout + run.stderr).slice(-4000)}`);
    }
  }
}
