import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../testing/a11y';
import { HighlightedText } from './highlighted-text';

describe('HighlightedText', () => {
  it('marks the terms and keeps the whole text readable', async () => {
    const fixture = TestBed.createComponent(HighlightedText);
    fixture.componentRef.setInput('text', 'Anna pracuje dla <b>Acme</b>');
    fixture.componentRef.setInput('terms', ['anna', 'acme']);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect([...el.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['Anna', 'Acme']);
    // Markup in the text is shown as text, never parsed as HTML.
    expect(el.querySelector('b')).toBeNull();
    expect(el.textContent.replace(/\s+/g, ' ')).toContain('pracuje dla <b>');
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});
