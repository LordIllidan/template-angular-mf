---
name: new-feature
description: Add a new feature (page/route with UI and data access) following this repo's layered architecture. Use when asked to build a new screen, page, form or list.
---

# Adding a feature

1. **Plan first** for anything larger than one component: create
   `docs/exec-plans/active/<feature>.md` from `docs/exec-plans/TEMPLATE.md`.
2. **Create the folder** `src/app/features/<feature>/` with:
   - `data-access/` services/stores (signals; HTTP via `HttpClient`/`httpResource`; map API DTOs to view
     models here),
   - `ui/` presentational components (only `input()`/`output()`, no injected services),
   - `pages/` routed container components wiring data-access to ui,
   - `model/` types and pure functions shared by the layers above (imports nothing from the app).
3. **Generate** components with the CLI so conventions apply:
   `pnpm exec ng g component features/<feature>/ui/<name> --type=""` (OnPush and SCSS are defaults).
4. **Route it**:
   - remote: add a child route in `src/app/remote-entry/remote.routes.ts` (relative path, lazy
     `loadComponent`). Provide feature-scoped services via route `providers`.
   - shell: add a route in `src/app/app.routes.ts` before the `**` route.
5. **Rules that lint enforces** (read the error message, it tells you the fix):
   - features never import other features: move shared code to `src/app/shared` or `src/app/core`;
   - no `setTimeout` workarounds, no `any` casts, no Federation APIs outside `src/main.ts`;
   - `ui/` never imports `data-access/` or `pages/` (types go to `model/`), no cycles (`just arch`);
   - no hard-coded colors or `::ng-deep` in styles: use `var(--mat-sys-*)` tokens (stylelint).
   - UI follows `docs/references/ui-standards.md`: Material controls with `mat-label`, one `<h1>`
     per page, `routerLink` for navigation, buttons for actions, tokens for type, guarded motion.
6. **Tests**: a sibling `*.spec.ts` for every file outside `model/` (checked by `just arch`). Every
   component spec asserts `expect(await a11yViolations(fixture)).toEqual([]);` (from
   `src/testing/a11y.ts`) for each visible state. Give the route a Polish `title`. Add a
   Playwright test in `e2e/` for the main user path (`getByRole`/`getByTestId`, no CSS selectors) and
   add the page to `e2e/pages.ts` (a11y and visual QA gates).
7. **Verify**: `just check` and `just e2e`. Use the `verify-ui` skill to look at the result.
