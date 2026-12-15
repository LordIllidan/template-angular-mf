import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import { HitList } from './hit-list';

const hit = (chunkId: number, title: string) => ({
  chunkId,
  documentUri: `file:///docs/${String(chunkId)}.md`,
  title,
  heading: 'Rozdział 1',
  content: 'Anna Kowalska pracuje dla Acme Polska od 2021 roku.',
  score: 0.0312,
  channels: ['fts', 'vector'],
});

function render(hits: unknown[], selected: number | null = null) {
  const fixture = TestBed.createComponent(HitList);
  fixture.componentRef.setInput('hits', hits);
  fixture.componentRef.setInput('terms', ['acme']);
  fixture.componentRef.setInput('selected', selected);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('HitList', () => {
  it('shows title, heading, highlighted snippet and the source of each hit', async () => {
    const { fixture, el } = render([hit(1, 'Umowa'), hit(2, 'Regulamin')], 2);
    await fixture.whenStable();

    const items = el.querySelectorAll('[data-testid="hit"]');
    expect(items).toHaveLength(2);
    expect(items[0]?.querySelector('h3')?.textContent).toBe('Umowa');
    expect(items[0]?.textContent).toContain('Rozdział 1');
    expect(items[0]?.querySelector('mark')?.textContent).toBe('Acme');
    expect(items[0]?.textContent).toContain('pełnotekstowe, semantyczne');
    expect(items[1]?.id).toBe('hit-2');
    expect(items[1]?.classList.contains('selected')).toBe(true);
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('says when nothing was found', async () => {
    const { fixture, el } = render([]);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="no-hits"]')?.textContent).toContain('Brak wyników');
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});
