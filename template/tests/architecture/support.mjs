// Shared helpers for the architecture tests (not a test file itself).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const ROOT = join(import.meta.dirname, '..', '..');
export const APP = join(ROOT, 'src', 'app');

/** @param {string} dir @returns {string[]} */
export function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Repo-relative path with forward slashes. @param {string} file */
export const rel = (file) => relative(ROOT, file).split(sep).join('/');

/**
 * Exemption marker: `// arch-exempt: <rule> -- <reason>` anywhere in the file.
 * @param {string} file @param {string} rule
 */
export const exempt = (file, rule) => readFileSync(file, 'utf8').includes(`arch-exempt: ${rule}`);

/** @param {string[]} violations @param {string} fix */
export function expectNone(violations, fix) {
  assert.deepEqual(violations, [], `${fix}\nViolations:\n  ${violations.join('\n  ')}`);
}
