# UI standards: HTML, Material, SCSS, accessibility

Target: **WCAG 2.2 level AA**. Every rule below is enforced by a gate; the error message names the
rule id used here. Fix the markup or styles; do not add exemptions (humans review `arch-exempt`).

## Where each rule is checked

| Level | Tool | Checks | Command |
|---|---|---|---|
| Static template | angular-eslint template + accessibility rules | alt text, label/control, valid ARIA, focus, keyboard events, attribute order, control flow, template complexity | `just lint` |
| Template structure | `tests/architecture/ui-standards.test.mjs` (Angular compiler AST) | rules in the table below | `just arch` |
| Styles | stylelint (`.stylelintrc.json`, `tools/stylelint/`) | tokens, focus, motion, selectors, Sass | `just lint` |
| Component (jsdom) | axe-core via `a11yViolations(fixture)` (`src/testing/a11y.ts`) | WCAG 2.2 A/AA rules except color contrast | `just test` |
| Page (browser) | @axe-core/playwright, keyboard e2e | everything incl. contrast, landmarks, focus order | `just e2e` |

## Template rules (`just arch`)

| Rule id | Rule | Why |
|---|---|---|
| `material-button` | `<button>` uses `matButton`/`matIconButton`/`matFab` (or the `mat-*-button` attributes) | one look, focus ring, 48px touch target |
| `icon-button-name` | icon-only buttons have `aria-label` | WCAG 4.1.2 (tooltip is not a name) |
| `mat-icon-semantics` | `<mat-icon>` is `aria-hidden="true"` or has `aria-label` | WCAG 1.1.1, explicit decision |
| `form-control` | inputs are `<mat-form-field>` + `matInput`; checkbox/radio use `mat-checkbox`/`mat-radio-group`; `mat-select` inside a form field | labels, hints, errors wired for WCAG 1.3.1, 3.3.1 |
| `form-field-label` | each `<mat-form-field>` has `<mat-label>` | WCAG 3.3.2, placeholder is not a label |
| `material-table` | `<table mat-table>` only; no layout tables | roles, sorting, theming |
| `link` | internal navigation via `routerLink`; external `https://`, `mailto:`, `tel:`; no `href="#"`/`javascript:`; `target="_blank"` needs `rel="noopener noreferrer"` | SPA navigation, semantics, tabnabbing |
| `pointer-on-non-interactive` | no `(click)`/`(mousedown)`… on `div`, `span`, `tr`, `mat-card`… | WCAG 2.1.1 keyboard, 4.1.2 role |
| `presentational-tags` | no `<b> <i> <u> <center> <font>`… | use `<strong>`/`<em>`, CSS, `<mat-icon>` |
| `no-inline-svg-without-name` | `<svg>` is `aria-hidden="true"` or `role="img"` + `aria-label` | WCAG 1.1.1 |
| `heading-structure` | one `<h1>` in each routed page (`*-page.ts`) and nowhere else; no skipped levels | WCAG 1.3.1, 2.4.6 |
| `template-size` | template at most 100 lines | split into `ui/` components |
| `a11y-spec` | every component spec calls `a11yViolations(fixture)` | regressions caught in unit tests |
| route title | every route with `component`/`loadComponent` has a Polish `title` | WCAG 2.4.2 |
| document | `src/index.html` has `<html lang>` and does not block zoom | WCAG 3.1.1, 1.4.4 |

## Style rules (`just lint`)

- Colors only from theme tokens: `var(--mat-sys-*)` (no hex, named, `rgb()`, `hsl()`).
- Typography only from type-scale tokens: `font: var(--mat-sys-body-medium)` (tokens use rem, so
  text scales: WCAG 1.4.4).
- Do not remove focus outlines (`outline: none/0`); restyle with `:focus-visible` (WCAG 2.4.7).
- Animations and transitions only inside `@media (prefers-reduced-motion: no-preference)`
  (WCAG 2.3.3).
- Selectors: classes only, no ids, no `*`, no `a.link` qualifying, specificity at most `0,3,0`,
  at most 3 compound selectors, nesting at most 3.
- No Material/CDK internals (`.mat-mdc-*`, `.mdc-*`, `.cdk-*`), no `::ng-deep`, no
  `:host-context`. Customize with `mat.*-overrides` mixins or CSS custom properties.
- Sass: `@use` (never `@import`), no `@extend`, no `!important`, no print units.

## Layout and keyboard (shell)

- The shell renders a skip link ("Przejdź do treści") as the first tab stop; it moves focus to
  `<main>` (WCAG 2.4.1). Remotes render inside `<main>`: do not add another `<main>` in a remote page.
- Every page component starts with `<h1>`; remotes' pages use `<h1>` too (one page is shown at a time).
- Use `data-testid` for test hooks, roles/labels for e2e locators.

## Adding a component checklist

1. Material component for every control; `mat-label` for every field.
2. Headings in order; icons decided (decorative or labelled).
3. Styles via tokens; motion guarded.
4. Spec with behaviour **and** `expect(await a11yViolations(fixture)).toEqual([]);` for each state
   (empty, filled, error).
5. New page: add it to `e2e/pages.ts` (axe and visual QA: reflow at 320 px, no overlapping controls).
