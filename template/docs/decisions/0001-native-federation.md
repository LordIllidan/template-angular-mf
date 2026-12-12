# 0001: Native Federation v4 for micro-frontends

- Status: accepted (from template `angular-mf`)
- Date: 2026-12-11

## Context

The system consists of a shell (host) and many domain micro-frontends, each in its own repository,
deployed independently. Angular 22 uses the esbuild-based application builder.

## Decision

Use `@angular-architects/native-federation` (v4, versioned with Angular) with:

- runtime registry `public/remotes.json` in the shell (dynamic host), so environments differ by config
  only, and a developer override via query parameter;
- one exposed module per remote: `./routes` (see `docs/contract.md`);
- shared singletons with strict versions, generated from `package.json`;
- Angular Material + CDK as the common UI library.

## Consequences

- Shell and remotes must stay on the same Angular minor; upgrades are coordinated (Renovate group,
  `check-shared-compat`).
- A broken remote must not break the shell: the shell renders a fallback page (tested in e2e).
- Webpack Module Federation is not used; React remotes will need a separate decision (web components or
  Module Federation 2.0 interop).
