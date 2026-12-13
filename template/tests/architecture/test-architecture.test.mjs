// Architecture of the tests themselves (run: `just arch`; docs/references/test-architecture.md).
// Unit specs are isolated and deterministic, sit next to the file they test and import it, and every
// test asserts something. Tests that break these rules pass while checking nothing, or fail at random.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, it } from 'node:test';
import { APP, ROOT, expectNone, rel, walk } from './support.mjs';

const unitSpecs = walk(join(ROOT, 'src')).filter((f) => f.endsWith('.spec.ts'));
const e2eSpecs = walk(join(ROOT, 'e2e')).filter((f) => f.endsWith('.spec.ts'));
const allSpecs = [...unitSpecs, ...e2eSpecs];

/** Source with string contents and comments blanked out (keeps line numbers). @param {string} file */
function code(file) {
  return readFileSync(file, 'utf8').replace(
    /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (match) => match.replace(/[^\n]/g, ' '),
  );
}

/** "file:line: text" for every line of `files` matching `pattern`. @param {string[]} files @param {RegExp} pattern */
function violations(files, pattern) {
  return files.flatMap((file) =>
    code(file)
      .split('\n')
      .flatMap((line, index) =>
        pattern.test(line) ? [`${rel(file)}:${String(index + 1)}: ${line.trim()}`] : [],
      ),
  );
}

/** Every `it(...)` / `test(...)` call with its full argument text. @param {string} file */
function testCalls(file) {
  const source = code(file);
  const original = readFileSync(file, 'utf8');
  /** @type {{ name: string, body: string }[]} */
  const calls = [];
  for (const match of source.matchAll(/(?<![.\w])(it|test)\(/g)) {
    const open = match.index + match[0].length;
    let depth = 1;
    let index = open;
    while (index < source.length && depth > 0) {
      if (source[index] === '(') depth++;
      if (source[index] === ')') depth--;
      index++;
    }
    const name = /^\s*(['"`])(.*?)\1/.exec(original.slice(open))?.[2] ?? '?';
    calls.push({ name, body: source.slice(open, index) });
  }
  return calls;
}

describe('test architecture: isolation', () => {
  it('unit specs import the file they test (one spec per file, next to it)', () => {
    const bad = unitSpecs
      .filter((f) => f.startsWith(APP))
      .filter((f) => {
        const subject = basename(f).replace(/\.spec\.ts$/, '');
        return !new RegExp(`from '\\./${subject.replace(/\./g, '\\.')}'`).test(
          readFileSync(f, 'utf8'),
        );
      })
      .map(rel);
    expectNone(
      bad,
      "A spec tests its sibling: x.spec.ts imports from './x'. Move or split the spec.",
    );
  });

  it('unit specs do no real I/O (network, storage of the machine)', () => {
    const io = violations(
      unitSpecs,
      /\bfetch\(|\bXMLHttpRequest\b|\bnew\s+WebSocket\(|\bnew\s+EventSource\(|from\s+'node:/,
    );
    const realHttp = unitSpecs
      .filter(
        (f) =>
          /\bprovideHttpClient\(/.test(code(f)) && !/\bprovideHttpClientTesting\(/.test(code(f)),
      )
      .map((f) => `${rel(f)}: provideHttpClient() without provideHttpClientTesting()`);
    expectNone(
      [...io, ...realHttp],
      'Unit specs use HttpTestingController (provideHttpClientTesting) and fakes; real HTTP is for e2e.',
    );
  });

  it('model specs are pure (no TestBed, no Angular testing)', () => {
    const bad = violations(
      unitSpecs.filter((f) => rel(f).includes('/model/')),
      /@angular\/core\/testing|\bTestBed\b/,
    );
    expectNone(bad, 'model/ holds pure functions: call them directly, without TestBed.');
  });
});

describe('test architecture: determinism', () => {
  it('specs do not depend on the clock, real timers or chance', () => {
    const files = allSpecs.filter((f) => !/\bvi\.useFakeTimers\(/.test(code(f)));
    const bad = violations(
      files,
      /\bsetTimeout\(|\bsetInterval\(|\bDate\.now\(|\bnew\s+Date\(\s*\)|\bMath\.random\(|\bperformance\.now\(|\bwaitForTimeout\(/,
    );
    expectNone(
      bad,
      'Use vi.useFakeTimers() / fixed dates in unit specs and web-first assertions (await expect(...)) in e2e, never sleeps.',
    );
  });
});

describe('test architecture: every test checks something', () => {
  it('every it()/test() has an expect()', () => {
    const bad = allSpecs.flatMap((file) =>
      testCalls(file)
        .filter((call) => !/\bexpect(\.\w+)?\(/.test(call.body))
        .map((call) => `${rel(file)}: ${call.name}`),
    );
    expectNone(bad, 'A test without expect() passes whatever the code does.');
  });

  it('no skipped or focused tests', () => {
    const bad = violations(
      allSpecs,
      /\b(it|test|describe)\.(skip|only|todo|fixme)\b|(?<![.\w])(xit|xdescribe|fit|fdescribe)\(/,
    );
    expectNone(
      bad,
      'A skipped test checks nothing; a focused one silences the rest. Fix or delete (human approval).',
    );
  });
});
