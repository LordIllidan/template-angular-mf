import { expect, test } from '@playwright/test';

import { PAGES } from './pages';

// Visual QA gate (docs/references/change-review.md): every page at mobile, tablet and desktop width.
//   - no horizontal scrolling at 320 CSS px (WCAG 2.2 1.4.10 Reflow) and at the other widths,
//   - no visible interactive elements overlapping each other (a covered button cannot be used),
//   - a full-page screenshot per width is attached to the report for the agent and the reviewer to look at
//     (test-results/visual-*/<width>.png; CI uploads playwright-report). Evidence, not pixel baselines.
const VIEWPORTS = [
  { name: 'mobile', width: 320, height: 640 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

const INTERACTIVE =
  'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [tabindex]:not([tabindex="-1"])';

for (const { name, path, ready } of PAGES) {
  for (const viewport of VIEWPORTS) {
    test(`visual: ${name} @ ${viewport.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(path);
      await expect(page.getByTestId(ready)).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, 'page scrolls horizontally (WCAG 1.4.10 Reflow)').toBeLessThanOrEqual(0);

      const overlaps = await page.evaluate((selector) => {
        const visible = [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.width > 0 &&
            box.height > 0 &&
            el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
          );
        });
        const label = (el: HTMLElement): string =>
          `${el.tagName.toLowerCase()}${el.dataset['testid'] ? `[data-testid=${el.dataset['testid']}]` : ''} "${el.textContent.trim().slice(0, 30)}"`;
        const found: string[] = [];
        visible.forEach((a, i) => {
          for (const b of visible.slice(i + 1)) {
            if (a.contains(b) || b.contains(a)) continue;
            const ra = a.getBoundingClientRect();
            const rb = b.getBoundingClientRect();
            const x = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const y = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            // 1px tolerance for borders that touch.
            if (x > 1 && y > 1) found.push(`${label(a)} overlaps ${label(b)}`);
          }
        });
        return found;
      }, INTERACTIVE);
      expect(overlaps, 'interactive elements overlap').toEqual([]);

      // Kept in test-results/ (local) and attached to the HTML report (CI artifact).
      const screenshot = testInfo.outputPath(`${viewport.name}.png`);
      await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
      await testInfo.attach(`${name} @ ${viewport.name}`, {
        path: screenshot,
        contentType: 'image/png',
      });
    });
  }
}
