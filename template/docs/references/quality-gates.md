# Quality gates

| Layer | When | What | Where |
|---|---|---|---|
| L0 | after each agent edit | Prettier on the edited file | `.claude/hooks/format-file.mjs` |
| L1 | agent stops / git commit / push | `just check-fast`; staged: Prettier, ESLint, stylelint, markdownlint, gitleaks (if installed) | Stop hook, `lefthook.yml` |
| L2 | every PR | `just check`, Playwright e2e + axe, image build + smoke + SBOM + Grype, gitleaks, osv-scanner, zizmor, actionlint, hadolint, Opengrep, CodeQL | `.github/workflows/ci.yml`, `security.yml` |
| L3 | weekly / manual | security scans on schedule, ZAP baseline + Strix AI pentest on the running container, Renovate (3-day cooldown) | `security.yml`, `dast.yml`, `renovate.json` |
| System | system wrapper repo | composed e2e of shell + remotes, `check-shared` against deployed shell, Strix against the ephemeral environment | system repo |

## What each tool guards

| Concern | Tool | Config | Fails on |
|---|---|---|---|
| Layers between folders | eslint-plugin-boundaries | `eslint.config.mjs` | forbidden import (while editing) |
| Graph: cycles, orphans, feature layering, undeclared/dev deps in prod code | dependency-cruiser | `.dependency-cruiser.cjs` | `just arch` |
| Folder layout, kebab-case, no barrels, spec per file, presentational `ui/` | node:test | `tests/architecture/` | `just arch` |
| TS correctness, complexity/size limits, Angular, RxJS, security sinks | ESLint (typescript-eslint strict, angular-eslint, rxjs-x) | `eslint.config.mjs` | `just lint` |
| Templates + accessibility (static) | angular-eslint template + a11y rules | `eslint.config.mjs` | `just lint` |
| HTML semantics, Material usage, headings, links, route titles (WCAG 2.2) | node:test + Angular compiler AST | `tests/architecture/ui-standards.test.mjs`, [ui-standards.md](ui-standards.md) | `just arch` |
| Component accessibility | axe-core in unit tests (`a11yViolations`) | `src/testing/a11y.ts` | `just test` |
| Test hygiene (`.only`, no assertions, sleeps, CSS locators) | @vitest/eslint-plugin, eslint-plugin-playwright | `eslint.config.mjs` | `just lint` |
| Styles: theme tokens for color/typography, focus outline, reduced motion, selector limits, no Material internals / `::ng-deep` / `@import` (SCSS + inline styles) | stylelint + postcss-angular + `tools/stylelint/` | `.stylelintrc.json` | `just lint` |
| Docs agents read | markdownlint | `.markdownlint-cli2.jsonc` | `just lint` |
| Accessibility (rendered) | @axe-core/playwright (WCAG 2.2 AA), keyboard tests | `e2e/a11y.spec.ts` | `just e2e` |
| Visual QA (rendered) | Playwright at 320/768/1440 px: no horizontal scroll (WCAG 1.4.10), no overlapping controls, screenshots in the report | `e2e/visual.spec.ts` | `just e2e` |
| Dead code / unused deps | knip | `knip.json` | `just check` |
| Licenses of shipped deps | `scripts/check-licenses.mjs` (allowlist) | same file | `just check` |
| Bundle size | Angular budgets | `angular.json` | `just build` |

## Security

| Kind | Tool | When |
|---|---|---|
| Secrets | gitleaks | commit (if installed), PR |
| Dependencies (SCA) | osv-scanner (lockfile), Grype (image SBOM from Syft) | PR, weekly |
| SAST | Opengrep (community rules + `.opengrep/*.yml`), CodeQL (needs GHAS on private repos) | PR |
| CI / container config | zizmor, actionlint, hadolint | PR |
| Browser hardening | CSP + security headers in `nginx.conf.template` (`CSP_REMOTE_ORIGINS` per environment), ZAP 10038/10020/10021 = FAIL | image, weekly |
| Session | BFF cookie session, no tokens in the browser (`core/auth`, docs/contract.md#5-authentication-and-api-calls) | always |
| DAST | ZAP baseline (`.zap/rules.tsv`) | weekly, manual |
| AI pentest | Strix (`.strix/instructions.md`), optional: needs `STRIX_LLM` + `LLM_API_KEY` secrets; sends code and traffic to the LLM provider; `--max-budget` caps cost | weekly, manual |

Rules for agents: findings are fixed, not suppressed. Suppressions (`nosemgrep`, `eslint-disable`,
`arch-exempt`, ZAP `IGNORE`) need a reason in the same line and human review.

Supply chain: pnpm `minimumReleaseAge` (3 days), dependency lifecycle scripts blocked (`allowBuilds`),
GitHub Actions pinned to commit SHAs, downloaded tools checksum-verified, `persist-credentials: false`,
harden-runner.

Rule of thumb: when a review comment repeats, turn it into a lint rule, a test or a hook,
with an error message that explains the fix.

## Enforcement

CI only reports until GitHub blocks the merge. Once per repository a repo admin runs `just protect`
(`scripts/protect-github.sh`): a ruleset on the default branch with pull requests only, every pull request
check from `.github/workflows` required on the latest commit, no force-push or deletion and no bypass, plus
the `approved:<kind>` labels. Re-run it after adding or renaming a workflow job. `just protect 1` also
requires one approving review (use it as soon as a second person reviews). Rulesets on private repositories
need GitHub Pro or Team; without them the gates are advisory and only the local hooks below hold.

Locally, the agent cannot commit, push or merge on the default branch (PreToolUse hook
`.claude/hooks/protect-branch.sh`, `gh pr merge` denied) and lefthook refuses a push to main
(`scripts/check-push-target.sh`; creating the branch in a new repository is allowed).

## Agent harness

Gates against "fake green" (edited/skipped tests, suppressions, gate changes, new dependencies, oversized
changes, tests that never failed, flaky tests, endless fix loops): [agent-harness.md](agent-harness.md). Material for the human reviewer
(review pack, PR description, visual QA): [change-review.md](change-review.md). Rules for the
test code itself (isolation, determinism, assertions): [test-architecture.md](test-architecture.md).
