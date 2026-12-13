// Mutation testing (`just mutation`, weekly in CI): changes the code in small ways (e.g. >= to >) and checks
// that some unit test fails. Survived mutants = tests that execute code without checking it (rule R07).
// The "command" runner runs `ng test` because the Angular unit-test builder owns the Vitest config.
// Scope: logic (data access, models, core); templates and wiring are covered by e2e and axe.
export default {
  testRunner: 'command',
  commandRunner: { command: 'pnpm exec ng test --watch=false' },
  mutate: [
    'src/app/**/data-access/**/*.ts',
    'src/app/**/model/**/*.ts',
    'src/app/core/**/*.ts',
    '!src/**/*.spec.ts',
  ],
  coverageAnalysis: 'off',
  concurrency: 2,
  timeoutMS: 120000,
  reporters: ['html', 'clear-text', 'progress'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  thresholds: { high: 80, low: 60, break: null },
};
