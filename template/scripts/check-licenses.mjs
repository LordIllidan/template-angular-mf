#!/usr/bin/env node
// License gate for PRODUCTION dependencies (the code shipped to browsers).
// Dev tooling is not distributed, so only `--prod` packages are checked.
//
// Usage: node scripts/check-licenses.mjs     (also: just licenses)
// To accept a new license, a human edits ALLOWED below (legal decision, not an agent one).
import { execFileSync } from 'node:child_process';

const ALLOWED = new Set([
  'MIT',
  'MIT-0',
  'ISC',
  '0BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'CC0-1.0',
  'Unlicense',
]);

const output = execFileSync('pnpm', ['licenses', 'list', '--json', '--prod'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
/** @type {Record<string, Array<{ name: string, versions: string[] }>>} */
const byLicense = JSON.parse(output);

/** SPDX expressions: "(A OR B)" passes if any side is allowed, "(A AND B)" if all are. */
function isAllowed(expression) {
  const expr = expression.replace(/[()]/g, '').trim();
  if (/ OR /i.test(expr)) return expr.split(/ OR /i).some((part) => isAllowed(part));
  if (/ AND /i.test(expr)) return expr.split(/ AND /i).every((part) => isAllowed(part));
  return ALLOWED.has(expr);
}

const violations = Object.entries(byLicense)
  .filter(([license]) => !isAllowed(license))
  .flatMap(([license, pkgs]) => pkgs.map((p) => `${p.name}@${p.versions.join(',')}: ${license}`));

if (violations.length > 0) {
  console.error('✗ Production dependencies with licenses outside the allowlist:');
  for (const v of violations) console.error(`  ${v}`);
  console.error(
    'Fix: replace the package with an MIT/Apache/BSD alternative, or ask a human to approve the ' +
      'license and add it to ALLOWED in scripts/check-licenses.mjs.',
  );
  process.exit(1);
}
const count = Object.values(byLicense).reduce((n, pkgs) => n + pkgs.length, 0);
console.log(`✓ ${count} production packages, all licenses allowed.`);
