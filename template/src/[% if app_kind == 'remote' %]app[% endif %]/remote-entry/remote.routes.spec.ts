import { routes } from './remote.routes';

// Contract test: the shell relies on this shape (docs/contract.md).
describe('remote contract: ./routes', () => {
  it('exports a non-empty `routes` array', () => {
    expect(Array.isArray(routes)).toBe(true);
    expect(routes.length).toBeGreaterThan(0);
  });

  it('uses only relative paths', () => {
    for (const route of routes) {
      expect(route.path?.startsWith('/') ?? false).toBe(false);
    }
  });

  it('has a default (empty path) route that the shell can navigate to', () => {
    expect(routes.some((r) => r.path === '')).toBe(true);
  });
});
