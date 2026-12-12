// PostToolUse hook: formats the file the agent just edited (L0 gate, < 2 s).
// Never blocks: formatting problems are reported by `just check-fast` later.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { extname } from 'node:path';

const FORMATTED = new Set([
  '.ts',
  '.mjs',
  '.js',
  '.html',
  '.scss',
  '.css',
  '.json',
  '.md',
  '.yml',
  '.yaml',
]);

let input = '';
for await (const chunk of process.stdin) input += chunk;

try {
  const event = JSON.parse(input);
  const file = event?.tool_input?.file_path;
  if (typeof file === 'string' && existsSync(file) && FORMATTED.has(extname(file))) {
    spawnSync('pnpm', ['exec', 'prettier', '--write', '--ignore-unknown', file], {
      stdio: 'ignore',
      shell: process.platform === 'win32',
      cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
    });
  }
} catch {
  // ignore malformed input
}
process.exit(0);
