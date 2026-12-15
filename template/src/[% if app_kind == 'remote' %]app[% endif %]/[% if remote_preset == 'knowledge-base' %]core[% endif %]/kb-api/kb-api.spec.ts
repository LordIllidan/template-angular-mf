import { TestBed } from '@angular/core/testing';
import { KB_API_BASE, kbUrl } from './kb-api';

describe('kbUrl', () => {
  it('joins the base path and the endpoint with exactly one slash', () => {
    expect(kbUrl('/api', 'search')).toBe('/api/search');
    expect(kbUrl('/api/kb/', '/graph/expand')).toBe('/api/kb/graph/expand');
  });
});

describe('KB_API_BASE', () => {
  it('defaults to a same-origin /api path (the gateway adds the token)', () => {
    expect(TestBed.inject(KB_API_BASE)).toMatch(/^\/api/);
  });
});
