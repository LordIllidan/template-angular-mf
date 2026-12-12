// Stop hook: before the agent finishes a turn that changed code, run the fast gate
// (`just check-fast`). On failure, exit code 2 sends the agent back to work with the errors.
import { spawnSync } from 'node:child_process';

let input = '';
for await (const chunk of process.stdin) input += chunk;

let event = {};
try {
  event = JSON.parse(input);
} catch {
  // ignore malformed input
}

// Avoid infinite loops: if we already blocked once in this stop sequence, let the agent stop.
if (event.stop_hook_active === true) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const shell = process.platform === 'win32';

// Only run when source files changed (skip pure Q&A turns).
const status = spawnSync(
  'git',
  ['status', '--porcelain', '--', 'src', 'e2e', 'public', 'scripts'],
  {
    cwd,
    encoding: 'utf8',
    shell,
  },
);
if (status.status !== 0 || status.stdout.trim() === '') process.exit(0);

const result = spawnSync('just', ['check-fast'], { cwd, encoding: 'utf8', shell });
if (result.status === 0) process.exit(0);

const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim().split('\n');
const tail = output.slice(-80).join('\n');
process.stderr.write(
  `\`just check-fast\` failed. Fix the root cause (do not disable rules or skip tests), ` +
    `then run it again.\n\n${tail}\n`,
);
process.exit(2);
