// @ts-check
// Dependency graph rules (run: `just arch`). ESLint boundaries guards layers while editing;
// this file guards graph-level properties ESLint cannot see: cycles, orphans, dependency hygiene
// and the layering INSIDE a feature (pages -> ui / data-access -> model).
// Every rule has a `comment` that tells how to fix the violation. See ARCHITECTURE.md#layers.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Circular import. Extract the shared part into a third module (model/ or shared/) that both ' +
        'sides import, or invert the dependency (pass data via inputs/outputs or an InjectionToken).',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      severity: 'error',
      comment:
        'File is not imported by anything. Wire it in (route, component imports) or delete it.',
      from: {
        orphan: true,
        pathNot: ['\.spec\.ts$', '\.d\.ts$', '^src/(main|bootstrap)\.ts$'],
      },
      to: {},
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      comment: 'Import cannot be resolved. Fix the path or add the package via a human (pnpm add).',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-non-package-json',
      severity: 'error',
      comment:
        'Package is used but not declared in package.json (works only by accident via hoisting). ' +
        'Ask a human to add it to dependencies.',
      from: {},
      to: { dependencyTypes: ['npm-no-pkg', 'npm-unknown'] },
    },
    {
      name: 'not-to-dev-dep',
      severity: 'error',
      comment:
        'Production code imports a devDependency. Move the package to dependencies (it becomes a ' +
        'shared federation singleton, ask a human) or keep the import in tests only.',
      from: { path: '^src/', pathNot: ['\.spec\.ts$', '^src/main\.ts$', '^src/testing/'] },
      to: { dependencyTypes: ['npm-dev'], dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'not-to-spec',
      severity: 'error',
      comment: 'Production code must not import test files. Move the helper out of the spec.',
      from: { pathNot: '\.spec\.ts$' },
      to: { path: '\.spec\.ts$' },
    },
    {
      name: 'testing-only-in-specs',
      severity: 'error',
      comment:
        'src/testing/ holds test helpers (e.g. a11yViolations). Import them only from *.spec.ts.',
      from: { pathNot: ['\.spec\.ts$', '^src/testing/'] },
      to: { path: '^src/testing/' },
    },
    {
      name: 'feature-ui-is-presentational',
      severity: 'error',
      comment:
        'ui/ components are presentational: receive data via input() and report via output(). ' +
        'Inject data-access in the page (pages/) and pass data down.',
      from: { path: '^src/app/features/([^/]+)/ui/' },
      to: { path: '^src/app/features/$1/(data-access|pages)/' },
    },
    {
      name: 'feature-data-access-no-ui',
      severity: 'error',
      comment:
        'data-access/ holds state and API calls only. It must not depend on pages/ or ui/; ' +
        'move view logic to the component.',
      from: { path: '^src/app/features/([^/]+)/data-access/' },
      to: { path: '^src/app/features/$1/(ui|pages)/' },
    },
    {
      name: 'model-is-leaf',
      severity: 'error',
      comment: 'model/ holds types and pure functions only; it must not import other app code.',
      from: { path: '^src/app/features/([^/]+)/model/' },
      to: { path: '^src/app/', pathNot: '^src/app/features/$1/model/' },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.app.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
