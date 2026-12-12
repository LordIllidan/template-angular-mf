#!/usr/bin/env node
// Checks that shared (singleton) dependencies of this build are compatible with a deployed
// counterpart (shell <-> remote). Incompatible singletons make the composed app load two
// copies of Angular or fail at runtime, which unit tests in a single repo cannot detect.
//
// Usage:
//   node scripts/check-shared-compat.mjs                      # local sanity check only
//   node scripts/check-shared-compat.mjs <remoteEntry.json URL>
//   SHARED_REFERENCE_URL=<url> node scripts/check-shared-compat.mjs
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const entryPath = join('dist', pkg.name, 'browser', 'remoteEntry.json');

/** @returns {Promise<{name: string, shared: Array<{packageName: string, version: string, requiredVersion: string, singleton: boolean, strictVersion: boolean}>}>} */
async function readLocalEntry() {
  try {
    return JSON.parse(await readFile(entryPath, 'utf8'));
  } catch {
    console.error(`✗ ${entryPath} not found. Run \`just build\` first.`);
    process.exit(1);
  }
}

function parse(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version);
  return m ? m.slice(1, 4).map(Number) : null;
}

function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Minimal semver range check for the forms Native Federation emits: exact, ~x.y.z, ^x.y.z. */
function satisfies(version, range) {
  const v = parse(version);
  const r = parse(range.replace(/^[~^=]/, ''));
  if (!v || !r) return true; // unknown format: do not block, the runtime will decide
  if (range.startsWith('~')) return v[0] === r[0] && v[1] === r[1] && compare(v, r) >= 0;
  if (range.startsWith('^')) {
    if (r[0] > 0) return v[0] === r[0] && compare(v, r) >= 0;
    return v[0] === 0 && v[1] === r[1] && compare(v, r) >= 0;
  }
  return compare(v, r) === 0;
}

const local = await readLocalEntry();
const errors = [];

// 1) Local sanity: all Angular framework packages must be on the same major.minor.
const angular = local.shared.filter((s) => s.packageName.startsWith('@angular/'));
const minors = new Set(angular.map((s) => s.version.split('.').slice(0, 2).join('.')));
if (minors.size > 1) {
  errors.push(
    `Angular packages are on different minor versions (${[...minors].join(', ')}). ` +
      'Align all @angular/* dependencies in package.json and reinstall.',
  );
}

// 2) Compare with a deployed counterpart, when given.
const referenceUrl = process.argv[2] ?? process.env.SHARED_REFERENCE_URL;
if (referenceUrl) {
  const response = await fetch(referenceUrl);
  if (!response.ok) {
    console.error(`✗ Cannot fetch ${referenceUrl}: HTTP ${response.status}`);
    process.exit(1);
  }
  const reference = await response.json();
  const byName = new Map(reference.shared.map((s) => [s.packageName, s]));
  for (const mine of local.shared.filter((s) => s.singleton)) {
    const theirs = byName.get(mine.packageName);
    if (!theirs) continue;
    const ok =
      satisfies(mine.version, theirs.requiredVersion) &&
      satisfies(theirs.version, mine.requiredVersion);
    if (!ok) {
      errors.push(
        `${mine.packageName}: this build has ${mine.version} (requires ${mine.requiredVersion}), ` +
          `"${reference.name}" has ${theirs.version} (requires ${theirs.requiredVersion}). ` +
          'Upgrade the older side so both satisfy each other (shell first, then remotes).',
      );
    }
  }
  console.log(
    `Compared ${local.shared.length} shared packages with "${reference.name}" (${referenceUrl}).`,
  );
} else {
  console.log(
    'No reference given: local sanity check only (pass a remoteEntry.json URL to compare).',
  );
}

if (errors.length > 0) {
  for (const e of errors) console.error(`✗ ${e}`);
  process.exit(1);
}
console.log(`✓ shared dependencies of "${local.name}" are consistent`);
