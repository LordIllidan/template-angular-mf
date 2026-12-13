<!-- The prepare-pr skill fills this in. CI (change-review.yml) checks that every changed file, test and
review-first path is named below, and posts the review pack (change map) as a comment. -->

## Why

<!-- Problem, link to the plan (docs/exec-plans/...) or issue. If the change is large: why it cannot be split. -->

## Changes

<!-- One line per changed file: `path`: what changed and why. Group by layer as in the review pack. -->

## Testing

<!-- One line per added or changed test file: `path`: which behaviour or requirement it checks, and that it
failed before the change. Then: how to run it, what is not covered and why. -->

| Requirement | Unit | Integration | E2E | Risk if wrong |
|---|---|---|---|---|
|  |  |  |  |  |

## Risks

<!-- Every review-first path from the review pack: what could break, how it was checked. Otherwise "None". -->

## Verification

- [ ] `just check` passes
- [ ] `just e2e` passes (UI changes)
- [ ] Contract unchanged, or `docs/contract.md` updated and change is backward compatible
- [ ] No new runtime `dependencies` (or justified: they become shared singletons)
- [ ] UI change: screenshots from `just e2e` (desktop, tablet, mobile) checked; notable ones attached below
