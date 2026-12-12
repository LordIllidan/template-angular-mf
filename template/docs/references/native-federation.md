# Native Federation v4: notes for agents

Full docs: <https://native-federation.com/docs/v4/angular-adapter/> · LLM index: <https://native-federation.com/llms.txt>

- Build/serve go through `@angular-architects/native-federation:build`, which wraps the Angular
  esbuild targets `esbuild` and `serve-original` in `angular.json`. Change build options (styles,
  budgets, polyfills) in the `esbuild` target, not in `build`.
- `es-module-shims` polyfill is required (import maps in shim mode).
- `initFederation(manifest, { hostRemoteEntry })` must run before any shared package is imported.
  It resolves with `{ loadRemoteModule }`; the shell passes it into Angular via `ShellContext`.
  Do not use the deprecated top-level `loadRemoteModule` export.
- Unreachable remotes do not break `initFederation`; loading their modules rejects later, which the
  shell turns into a fallback route (`core/remotes/remote-routes.ts`).
- Shared packages come from `package.json` (`fromPackageJson()`), with all Angular secondary entry
  points kept (`includeSecondaries: { keepAll: true }`). Node-only entry points (`/schematics`,
  `/testing`) are skipped: if the build fails with "Could not resolve 'path'/'fs'", add the offending
  entry point to `skip` in `federation.config.mjs`.
- Build output: `dist/<project>/browser/remoteEntry.json` lists `shared` (with versions) and
  `exposes`. `scripts/check-shared-compat.mjs` reads it.
- Unit tests use the `esbuild` target (`test.options.buildTarget`), so federation is not involved.
