// UI standards tests (run: `just arch`): HTML semantics, Angular Material usage and WCAG 2.2 rules
// that ESLint template rules and axe cannot enforce. Templates (inline `template:` and
// `templateUrl` files) are parsed with the Angular compiler, so the checks see real elements.
// Rules and rationale: docs/references/ui-standards.md.
//
// Exemption: `// arch-exempt: <rule-id> -- <reason>` in the component .ts file. Humans review it.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { parseTemplate } from '@angular/compiler';
import ts from 'typescript';
import { APP, ROOT, exempt, expectNone, rel, walk } from './support.mjs';

const MAX_TEMPLATE_LINES = 100;
const MAT_BUTTON = [
  'matButton',
  'matIconButton',
  'matFab',
  'matMiniFab',
  'mat-button',
  'mat-flat-button',
  'mat-raised-button',
  'mat-stroked-button',
  'mat-icon-button',
  'mat-fab',
  'mat-mini-fab',
];
const ICON_BUTTON = ['matIconButton', 'mat-icon-button'];
const MAT_CONTROL = ['matInput', 'matNativeControl'];
const NATIVE_CONTROLS = new Set(['input', 'textarea', 'select']);
const NEEDS_FORM_FIELD = new Set(['mat-select', 'mat-chip-grid', 'mat-date-range-input']);
const INTERACTIVE = new Set([
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  'option',
  'mat-option',
  'mat-chip',
  'mat-chip-option',
  'mat-chip-row',
  'mat-list-option',
  'mat-checkbox',
  'mat-radio-button',
  'mat-slide-toggle',
  'mat-slider',
  'mat-select',
]);
const POINTER_EVENTS = new Set(['click', 'dblclick', 'mousedown', 'mouseup']);
const PRESENTATIONAL = new Set(['b', 'i', 'u', 'center', 'font', 'big', 'tt', 'strike', 's']);

// ---------- template discovery ----------

/**
 * @typedef {{ file: string; html: string; lineOffset: number; isPage: boolean }} Template
 * @returns {Template[]}
 */
function findTemplates() {
  const result = [];
  for (const file of walk(APP).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('@Component(')) continue;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const isPage = basename(file).endsWith('-page.ts');
    /** @param {ts.Node} node */
    const visit = (node) => {
      if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) {
        const init = node.initializer;
        const literal = ts.isNoSubstitutionTemplateLiteral(init) || ts.isStringLiteral(init);
        if (node.name.text === 'template' && literal) {
          const { line } = source.getLineAndCharacterOfPosition(init.getStart());
          result.push({ file, html: init.text, lineOffset: line, isPage });
        }
        if (node.name.text === 'templateUrl' && ts.isStringLiteral(init)) {
          const htmlFile = join(dirname(file), init.text);
          if (existsSync(htmlFile)) {
            result.push({ file, html: readFileSync(htmlFile, 'utf8'), lineOffset: 0, isPage });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return result;
}

// ---------- AST helpers (duck-typed: works across Angular compiler versions) ----------

/** @param {any} node */
const isElement = (node) =>
  typeof node?.name === 'string' &&
  Array.isArray(node.attributes) &&
  Array.isArray(node.outputs) &&
  !('tagName' in node);

/** @param {any} node @returns {any[]} */
function childrenOf(node) {
  const out = [];
  for (const key of ['children', 'branches', 'cases', 'empty', 'placeholder', 'loading', 'error']) {
    const value = node?.[key];
    if (Array.isArray(value)) out.push(...value);
    else if (value && typeof value === 'object') out.push(value);
  }
  return out;
}

/**
 * Visits every element with its ancestor elements (outermost first).
 * @param {any[]} nodes @param {(el: any, ancestors: any[]) => void} fn @param {any[]} [ancestors]
 */
function forEachElement(nodes, fn, ancestors = []) {
  for (const node of nodes) {
    if (isElement(node)) {
      fn(node, ancestors);
      forEachElement(childrenOf(node), fn, [...ancestors, node]);
    } else {
      forEachElement(childrenOf(node), fn, ancestors);
    }
  }
}

/** Static attribute value, or undefined. @param {any} el @param {string} name */
const attr = (el, name) => el.attributes.find((/** @type {any} */ a) => a.name === name)?.value;
/** Static or bound attribute/input/directive. @param {any} el @param {string[]} names */
const hasAny = (el, names) =>
  el.attributes.some((/** @type {any} */ a) => names.includes(a.name)) ||
  el.inputs.some((/** @type {any} */ i) => names.includes(i.name));
/** @param {any} el */
const hasAccessibleName = (el) => hasAny(el, ['aria-label', 'aria-labelledby']);
/** @param {any[]} ancestors @param {string} tag */
const inside = (ancestors, tag) => ancestors.some((a) => a.name === tag);
/** @param {any} el */
const tagMatches = (el, /** @type {RegExp} */ re) => re.test(el.name);

// ---------- rules ----------

/**
 * Each rule returns problems for one element. Messages say what to do instead.
 * @type {{ id: string; check: (el: any, ancestors: any[]) => string | undefined }[]}
 */
const ELEMENT_RULES = [
  {
    id: 'material-button',
    check: (el) =>
      el.name === 'button' && !hasAny(el, MAT_BUTTON)
        ? '<button> without a Material button directive. Use matButton / matIconButton / matFab ' +
          '(consistent look, focus ring, touch target).'
        : undefined,
  },
  {
    id: 'icon-button-name',
    check: (el) =>
      hasAny(el, ICON_BUTTON) && !hasAccessibleName(el)
        ? 'Icon-only button needs aria-label (WCAG 4.1.2). A tooltip is not an accessible name.'
        : undefined,
  },
  {
    id: 'mat-icon-semantics',
    check: (el) =>
      el.name === 'mat-icon' && attr(el, 'aria-hidden') !== 'true' && !hasAccessibleName(el)
        ? '<mat-icon> must be either decorative (aria-hidden="true") or meaningful (aria-label). ' +
          'Decide explicitly (WCAG 1.1.1).'
        : undefined,
  },
  {
    id: 'form-control',
    check: (el, ancestors) => {
      if (!NATIVE_CONTROLS.has(el.name)) return undefined;
      const type = attr(el, 'type');
      if (type === 'hidden') return undefined;
      if (type === 'checkbox' || type === 'radio') {
        return `<input type="${type}">: use <mat-checkbox> / <mat-radio-group> instead.`;
      }
      if (!hasAny(el, MAT_CONTROL) || !inside(ancestors, 'mat-form-field')) {
        return `<${el.name}> must be <mat-form-field> + matInput/matNativeControl (label, error and hint wiring for WCAG 1.3.1, 3.3.1).`;
      }
      return undefined;
    },
  },
  {
    id: 'form-control',
    check: (el, ancestors) =>
      NEEDS_FORM_FIELD.has(el.name) && !inside(ancestors, 'mat-form-field')
        ? `<${el.name}> must be inside <mat-form-field> with a <mat-label>.`
        : undefined,
  },
  {
    id: 'form-field-label',
    check: (el) => {
      if (el.name !== 'mat-form-field') return undefined;
      let labelled = false;
      forEachElement(childrenOf(el), (child) => {
        if (child.name === 'mat-label') labelled = true;
      });
      return labelled
        ? undefined
        : '<mat-form-field> needs a visible <mat-label>. A placeholder is not a label (WCAG 3.3.2).';
    },
  },
  {
    id: 'material-table',
    check: (el) =>
      el.name === 'table' && !hasAny(el, ['mat-table'])
        ? '<table> must use mat-table (sorting, a11y roles, theming). Layout tables are forbidden.'
        : undefined,
  },
  {
    id: 'link',
    check: (el) => {
      if (el.name !== 'a') return undefined;
      const routed = hasAny(el, ['routerLink']);
      const href = attr(el, 'href');
      const boundHref = el.inputs.some((/** @type {any} */ i) => i.name === 'href');
      if (!routed && href === undefined && !boundHref) {
        return '<a> without routerLink/href is not a link. Use <button matButton> for actions.';
      }
      if (href !== undefined) {
        if (/^(#|javascript:)/i.test(href) || href === '') {
          return `href="${href}": use <button matButton> for actions, routerLink for navigation.`;
        }
        if (href.startsWith('/') || !/^(https:|mailto:|tel:)/i.test(href)) {
          return `href="${href}": internal links use routerLink (no full reload); external links use https://.`;
        }
      }
      if (attr(el, 'target') === '_blank' && !/\bnoopener\b/.test(attr(el, 'rel') ?? '')) {
        return 'target="_blank" needs rel="noopener noreferrer" (tabnabbing).';
      }
      return undefined;
    },
  },
  {
    id: 'pointer-on-non-interactive',
    check: (el) => {
      const pointer = el.outputs.find((/** @type {any} */ o) => POINTER_EVENTS.has(o.name));
      if (!pointer || INTERACTIVE.has(el.name) || hasAny(el, MAT_BUTTON)) return undefined;
      return `(${pointer.name}) on <${el.name}> is not keyboard/screen-reader accessible. Use <button matButton> or a link (WCAG 2.1.1, 4.1.2).`;
    },
  },
  {
    id: 'presentational-tags',
    check: (el) =>
      PRESENTATIONAL.has(el.name)
        ? `<${el.name}> is presentational. Use <strong>/<em> for meaning, CSS for looks, <mat-icon> for icons.`
        : undefined,
  },
  {
    id: 'no-inline-svg-without-name',
    check: (el) =>
      tagMatches(el, /^(:svg:)?svg$/) &&
      attr(el, 'aria-hidden') !== 'true' &&
      !hasAccessibleName(el) &&
      attr(el, 'role') !== 'img'
        ? '<svg> must be aria-hidden="true" or role="img" with aria-label (WCAG 1.1.1).'
        : undefined,
  },
];

/** Heading checks need document order, so they run per template. @param {Template} t @param {any[]} nodes */
function headingProblems(t, nodes) {
  const problems = [];
  let previous = 0;
  let h1 = 0;
  forEachElement(nodes, (el, ancestors) => {
    const match = /^h([1-6])$/.exec(el.name);
    if (!match) return;
    const level = Number(match[1]);
    if (level === 1) {
      h1 += 1;
      if (!t.isPage) {
        problems.push('heading-structure: <h1> only in routed page components (*-page.ts).');
      }
      if (inside(ancestors, 'ng-template') || ancestors.some((a) => a.name === 'li')) {
        problems.push('heading-structure: <h1> must not repeat inside lists/loops.');
      }
    }
    if (previous > 0 && level > previous + 1) {
      problems.push(
        `heading-structure: <h${level}> after <h${previous}> skips a level (WCAG 1.3.1).`,
      );
    }
    previous = level;
  });
  if (t.isPage && h1 === 0) {
    problems.push('heading-structure: a page needs one <h1> naming it (WCAG 2.4.6).');
  }
  return problems;
}

// ---------- tests ----------

const templates = findTemplates();

describe('templates: HTML, Material and WCAG', () => {
  it('templates parse and stay small', () => {
    const problems = [];
    for (const t of templates) {
      const parsed = parseTemplate(t.html, rel(t.file));
      for (const e of parsed.errors ?? []) problems.push(`${rel(t.file)}: ${e.msg}`);
      const lines = t.html.split('\n').length;
      if (lines > MAX_TEMPLATE_LINES && !exempt(t.file, 'template-size')) {
        problems.push(`${rel(t.file)}: template has ${String(lines)} lines`);
      }
    }
    expectNone(
      problems,
      `Fix template errors; split templates over ${String(MAX_TEMPLATE_LINES)} lines into ui/ components.`,
    );
  });

  it('elements follow the Material + accessibility rules', () => {
    const problems = [];
    for (const t of templates) {
      const { nodes } = parseTemplate(t.html, rel(t.file));
      forEachElement(nodes, (el, ancestors) => {
        for (const rule of ELEMENT_RULES) {
          const message = rule.check(el, ancestors);
          if (message && !exempt(t.file, rule.id)) {
            const line = t.lineOffset + el.sourceSpan.start.line + 1;
            problems.push(`${rel(t.file)}:${String(line)} [${rule.id}] ${message}`);
          }
        }
      });
    }
    expectNone(problems, 'See docs/references/ui-standards.md for each rule id.');
  });

  it('headings form an outline: one <h1> per page, no skipped levels', () => {
    const problems = templates
      .filter((t) => !exempt(t.file, 'heading-structure'))
      .flatMap((t) =>
        headingProblems(t, parseTemplate(t.html, rel(t.file)).nodes).map(
          (p) => `${rel(t.file)}: ${p}`,
        ),
      );
    expectNone(problems, 'See docs/references/ui-standards.md#heading-structure.');
  });
});

describe('component tests check accessibility', () => {
  it('every component spec runs axe (a11yViolations)', () => {
    const problems = [...new Set(templates.map((t) => t.file))]
      .filter((file) => !exempt(file, 'a11y-spec'))
      .filter((file) => {
        const spec = file.replace(/\.ts$/, '.spec.ts');
        return !existsSync(spec) || !readFileSync(spec, 'utf8').includes('a11yViolations(');
      })
      .map(rel);
    expectNone(
      problems,
      'Add to the component spec: `expect(await a11yViolations(fixture)).toEqual([]);` ' +
        '(src/testing/a11y.ts) for each meaningful state (empty, filled, error).',
    );
  });
});

describe('routes and document', () => {
  it('every routed component has a page title (WCAG 2.4.2)', () => {
    const problems = [];
    for (const file of walk(APP).filter((f) => /\.routes\.ts$/.test(f))) {
      const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      /** @param {ts.Node} node */
      const visit = (node) => {
        if (ts.isObjectLiteralExpression(node)) {
          const keys = node.properties.map((p) =>
            p.name && ts.isIdentifier(p.name) ? p.name.text : '',
          );
          if (
            (keys.includes('component') || keys.includes('loadComponent')) &&
            !keys.includes('title')
          ) {
            const { line } = source.getLineAndCharacterOfPosition(node.getStart());
            problems.push(`${rel(file)}:${String(line + 1)}`);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    expectNone(
      problems,
      "Add `title: '...'` (Polish, unique) to the route. Screen readers announce it.",
    );
  });

  it('index.html declares the language and allows zoom (WCAG 3.1.1, 1.4.4)', () => {
    const html = readFileSync(join(ROOT, 'src', 'index.html'), 'utf8');
    const problems = [];
    if (!/<html[^>]*\slang="[a-z]{2}(-[A-Z]{2})?"/.test(html)) problems.push('missing <html lang>');
    if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(html)) {
      problems.push('viewport blocks zoom (user-scalable=no / maximum-scale=1)');
    }
    expectNone(problems, 'Fix src/index.html.');
  });
});
