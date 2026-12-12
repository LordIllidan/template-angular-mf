import type { ComponentFixture } from '@angular/core/testing';
import axe from 'axe-core';

/**
 * Runs axe-core WCAG 2.2 A/AA rules on a rendered component (unit-test level a11y gate).
 * Usage in every component spec: `expect(await a11yViolations(fixture)).toEqual([]);`
 * jsdom has no layout or colors, so color contrast and page-level rules (landmarks, one <h1>
 * per page) are checked in e2e/a11y.spec.ts against the real browser instead.
 */
export async function a11yViolations(fixture: ComponentFixture<unknown>): Promise<string[]> {
  await fixture.whenStable();
  const result = await axe.run(fixture.nativeElement as HTMLElement, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map(
    (v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
}
